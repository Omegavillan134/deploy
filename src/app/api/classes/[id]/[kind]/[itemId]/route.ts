import { z } from "zod";
import { db } from "@/lib/db";
import { getClassAccess } from "@/lib/class-access";

import { readUploads, UploadError } from "@/lib/read-uploads";

type Context = { params: Promise<{ id: string; kind: string; itemId: string }> };
const title = z.string().trim().min(1).max(140);
const schema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("announcements"), title, body: z.string().trim().min(1).max(10000) }).strict(),
  z.object({ kind: z.literal("assignments"), title, instructions: z.string().max(10000), points: z.coerce.number().int().min(0).max(1000), dueAt: z.string().datetime().nullable() }).strict(),
  z.object({ kind: z.literal("materials"), title, source: z.enum(["link", "file"]), url: z.string().max(1000).optional() }).strict(),
]);
const safeUrl = z.string().url().refine(value => ["https:", "http:"].includes(new URL(value).protocol));

async function access({ params }: Context) {
  
  const { user, cls, isTeacher } = await getClassAccess((await params).id);
  if (!user || !cls || !isTeacher) return { error: Response.json({ error: "Class content not found." }, { status: 404 }) };
  const where = { id: (await params).itemId, classId: cls.id };
  const item = (await params).kind === "announcements" ? await db.announcement.findFirst({ where })
    : (await params).kind === "assignments" ? await db.assignment.findFirst({ where })
    : (await params).kind === "materials" ? await db.material.findFirst({ where }) : null;
  if (!item) return { error: Response.json({ error: "Class content not found." }, { status: 404 }) };
  return { item, cls };
}

export async function PATCH(req: Request, context: Context) {
  const allowed = await access(context);
  if (allowed.error) return allowed.error;
  const { params } = context;
  const form = await req.formData().catch(() => null);
  if (!form) return Response.json({ error: "Invalid content details." }, { status: 400 });
  const data: Record<string, unknown> = { kind: (await params).kind };
  for (const [key, value] of form.entries()) {
    if (key === "kind") return Response.json({ error: "Invalid content details." }, { status: 400 });
    if (key !== "files" && key !== "removeAttachments") data[key] = value;
  }
  if ((await params).kind === "assignments" && data.dueAt === "") data.dueAt = null;
  const parsed = schema.safeParse(data);
  const remove = z.array(z.string().min(1).max(128)).max(50).safeParse(form.getAll("removeAttachments"));
  if (!parsed.success || !remove.success) return Response.json({ error: "Check the content details and try again." }, { status: 400 });
  const value = parsed.data;
  if (value.kind === "assignments" && value.dueAt) {
    const nextDue = new Date(value.dueAt);
    const previousDue = "dueAt" in allowed.item ? allowed.item.dueAt : null;
    if (nextDue.getTime() !== previousDue?.getTime() && nextDue.getTime() <= Date.now())
      return Response.json({ error: "Choose a future due date and time in Philippine time." }, { status: 400 });
  }
  if (value.kind === "materials" && value.source === "link" && !safeUrl.safeParse(value.url).success) return Response.json({ error: "Enter a valid HTTP or HTTPS link." }, { status: 400 });
  try {
    const uploads = await readUploads(form.getAll("files"));
    if (value.kind === "materials" && (uploads.length > 1 || (value.source === "link" && uploads.length))) return Response.json({ error: "Choose one replacement file." }, { status: 400 });
    if (value.kind === "materials" && value.source === "file" && !uploads.length && !('url' in allowed.item && allowed.item.url.startsWith('/api/attachments/'))) return Response.json({ error: "Choose a replacement file." }, { status: 400 });
    if (value.kind === "materials" && remove.data.length) return Response.json({ error: "Invalid attachment action." }, { status: 400 });
    await db.$transaction(async tx => {
      if (value.kind === "announcements") {
        const body = value.body.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\r\n?|\n/g, "<br>");
        await tx.announcement.update({ where: { id: (await params).itemId, classId: allowed.cls.id }, data: { title: value.title, body } });
      } else if (value.kind === "assignments") {
        await tx.assignment.update({ where: { id: (await params).itemId, classId: allowed.cls.id }, data: { title: value.title, instructions: value.instructions || null, points: value.points, dueAt: value.dueAt ? new Date(value.dueAt) : null } });
      } else {
        let url = value.url;
        let kind = "link";
        if (value.source === "file") {
          if (uploads.length) {
            const attachment = await tx.attachment.create({ data: uploads[0].attachment });
            url = `/api/attachments/${attachment.id}`; kind = uploads[0].kind;
          } else if ('url' in allowed.item && 'kind' in allowed.item) { url = allowed.item.url; kind = allowed.item.kind; }
        }
        await tx.material.update({ where: { id: (await params).itemId, classId: allowed.cls.id }, data: { title: value.title, url: url!, kind } });
      }
      if (value.kind !== "materials") {
        const owner = value.kind === "announcements" ? { announcementId: (await params).itemId } : { assignmentId: (await params).itemId };
        if (remove.data.length) {
          const owned = await tx.attachment.count({ where: { id: { in: [...new Set(remove.data)] }, ...owner } });
          if (owned !== new Set(remove.data).size) throw new Error("ATTACHMENT_OWNERSHIP");
          await tx.attachment.deleteMany({ where: { id: { in: remove.data }, ...owner } });
        }
        for (const upload of uploads) await tx.attachment.create({ data: { ...upload.attachment, ...owner } });
      }
    });
    return Response.json({ ok: true });
  } catch (error) {
    if (error instanceof UploadError) return Response.json({ error: error.message }, { status: 422 });
    return Response.json({ error: "Could not save changes. Please try again." }, { status: 400 });
  }
}

export async function DELETE(_req: Request, context: Context) {
  const allowed = await access(context);
  if (allowed.error) return allowed.error;
  const where = { id: (await context.params).itemId, classId: allowed.cls.id };
  try {
    if ((await context.params).kind === "announcements") await db.announcement.delete({ where });
    else if ((await context.params).kind === "assignments") await db.assignment.delete({ where });
    else await db.material.delete({ where });
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Could not delete this item. Please try again." }, { status: 400 }); }
}
