import { z } from "zod";
import { db } from "@/lib/db";
import { getClassAccess } from "@/lib/class-access";
import { readUploads, UploadError } from "@/lib/read-uploads";

const schema = z.object({
  title: z.string().min(1).max(140),
  kind: z.enum(["pdf", "link", "video", "doc"]).default("link"),
  url: z.string().url().max(1000),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, cls, isTeacher } = await getClassAccess((await params).id);
  if (!user || !cls) return Response.json({ error: "Not found." }, { status: 404 });
  if (!isTeacher) return Response.json({ error: "Not found." }, { status: 404 });

  if (req.headers.get("content-type")?.includes("multipart/form-data")) {
    const form = await req.formData().catch(() => null);
    const title = z.string().trim().min(1).max(140).safeParse(form?.get("title"));
    if (!form || !title.success) return Response.json({ error: "A material title is required." }, { status: 400 });
    try {
      const uploads = await readUploads(form.getAll("files"));
      if (!uploads.length) return Response.json({ error: "Choose at least one file." }, { status: 400 });
      const materials = await db.$transaction(async (tx) => {
        const created = [];
        for (const upload of uploads) {
          const attachment = await tx.attachment.create({ data: upload.attachment });
          const material = await tx.material.create({ data: {
            classId: cls.id, kind: upload.kind, url: `/api/attachments/${attachment.id}`,
            title: uploads.length === 1 ? title.data : `${title.data} - ${attachment.fileName}`.slice(0, 140),
          } });
          created.push(material);
        }
        return created;
      });
      return Response.json({ ok: true, id: materials[0].id, ids: materials.map((material) => material.id) }, { status: 201 });
    } catch (error) {
      if (error instanceof UploadError) return Response.json({ error: error.message }, { status: 422 });
      throw error;
    }
  }

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Title and a valid URL are required." }, { status: 400 });

  const m = await db.material.create({ data: { classId: cls.id, ...parsed.data } });
  return Response.json({ ok: true, id: m.id }, { status: 201 });
}
