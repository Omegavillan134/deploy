import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { getClassAccess } from "@/lib/class-access";

export async function GET(_: Request, { params }: { params: { id: string } }) {
  const user = await getSessionUser();
  if (!user) return new Response("Sign in first.", { status: 404 });

  const att = await db.attachment.findUnique({
    where: { id: params.id },
    include: {
      assignment: true,
      submission: { include: { assignment: true } },
      announcement: true,
    },
  });
  if (!att || !att.data) return new Response("Not found.", { status: 404 });

  const classId = att.assignment?.classId ?? att.announcement?.classId ?? att.submission?.assignment.classId ?? null;
  const isOwner = att.submission?.studentId === user.id;

  let ok = user.role === "ADMIN" || isOwner;
  if (!ok && classId) ok = (await getClassAccess(classId)).isMember;
  if (!ok) return new Response("Forbidden.", { status: 404 });

  const bytes = Buffer.from(att.data, "base64");
  return new Response(new Uint8Array(bytes), {
    headers: {
      "Content-Type": att.mimeType,
      "Content-Length": String(bytes.length),
      "Content-Disposition": `attachment; filename="${encodeURIComponent(att.fileName)}"`,
      "Cache-Control": "private, no-store",
    },
  });

  export async function DELETE(_: Request, { params }: { params: { id: string } }) {
    {
      const user = await getSessionUser();
      if (!user) return Response.json({ error: "Not found." }, { status: 404 });

      const att = await db.attachment.findUnique({
        where: { id: params.id },
        include: { submission: { include: { assignment: true } } },
      });
      if (!att) return Response.json({ error: "Not found." }, { status: 404 });

      if (att.submissionId) {
        if (att.submission?.studentId !== user.id)
          return Response.json({ error: "Not found." }, { status: 404 });
        const s = att.submission;
        if (s.status === "GRADED")
          return Response.json({ error: "This submission has been graded and can no longer be changed." }, { status: 403 });
        if (s.status === "SUBMITTED" || s.status === "LATE") {
          const pastDue = s.assignment.dueAt ? new Date() > s.assignment.dueAt : false;
          if (pastDue)
            return Response.json({ error: "The due date has passed. You cannot remove files." }, { status: 403 });
          return Response.json({ error: "Unhand your work first before removing files." }, { status: 403 });
        }
      } else {
        if (user.role !== "TEACHER" && user.role !== "ADMIN")
          return Response.json({ error: "Not found." }, { status: 404 });
      }

      await db.attachment.delete({ where: { id: att.id } });
      return Response.json({ ok: true });
    }
  }
}
