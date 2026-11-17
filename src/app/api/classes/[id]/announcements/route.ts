import { z } from "zod";
import { db } from "@/lib/db";
import { getClassAccess } from "@/lib/class-access";
import { notifyMany } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { readUploads, UploadError } from "@/lib/read-uploads";

const schema = z.object({ title: z.string().min(1).max(140), body: z.string().min(1).max(10000) });

function sanitize(html: string) {
  return html.replace(/<script[\s\S]*?<\/script>/gi, "").replace(/on\w+="[^"]*"/gi, "");
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, cls, isTeacher } = await getClassAccess((await params).id);
  if (!user || !cls) return Response.json({ error: "Not found." }, { status: 404 });
  if (!isTeacher) return Response.json({ error: "Not found." }, { status: 404 });
  const limit = await rateLimit(`announce:${user.id}:${cls.id}`, 30, 60_000);
  if (!limit.ok) return Response.json({ error: limit.unavailable ? "The service is temporarily unavailable. Please try again shortly." : "Slow down." }, { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSec) } });

  const multipart = req.headers.get("content-type")?.includes("multipart/form-data");
  const form = multipart ? await req.formData().catch(() => null) : null;
  const body = multipart ? { title: form?.get("title"), body: form?.get("body") } : await req.json().catch(() => null);
  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: "Title and message are required." }, { status: 400 });

  let uploads: Awaited<ReturnType<typeof readUploads>> = [];
  try { uploads = await readUploads(form?.getAll("files") ?? []); }
  catch (error) {
    if (error instanceof UploadError) return Response.json({ error: error.message }, { status: 422 });
    throw error;
  }
  const ann = await db.$transaction(async (tx) => {
    const announcement = await tx.announcement.create({
      data: { classId: cls.id, authorId: user.id, title: parsed.data.title, body: sanitize(parsed.data.body) },
    });
    for (const upload of uploads) await tx.attachment.create({ data: { ...upload.attachment, announcementId: announcement.id } });
    return announcement;
  });

  const students = await db.enrollment.findMany({ where: { classId: cls.id }, select: { userId: true } });
  await notifyMany(
    students.map((s) => s.userId),
    `New announcement in ${cls.name}`,
    parsed.data.title,
    `/dashboard/classes/${cls.id}`,
    "ANNOUNCEMENT"
  );
  return Response.json({ ok: true, id: ann.id }, { status: 201 });
}
