import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { isSubmissionClosed, SUBMISSION_CLOSED_MESSAGE } from "@/lib/submission-deadline";

import { MAX_UPLOAD_SIZE, uploadSelectionError, uploadContentError, uploadMimeType } from "@/lib/upload-rules";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Not found." }, { status: 404 });

  const form = await req.formData().catch(() => null);
  const file = form?.get("file");
  const assignmentId = form?.get("assignmentId")?.toString();
  const submissionId = form?.get("submissionId")?.toString();
  const announcementId = form?.get("announcementId")?.toString();
  if (!(file instanceof File) || [assignmentId, submissionId, announcementId].filter(Boolean).length !== 1)
    return Response.json({ error: "File and a target (assignment/submission/announcement) are required." }, { status: 400 });
  if (file.size > MAX_UPLOAD_SIZE) return Response.json({ error: "File exceeds the 4MB limit." }, { status: 413 });

  const selectionError = uploadSelectionError([file]);
  if (selectionError) return Response.json({ error: selectionError }, { status: 422 });

  let classId: string | null = null;
  let submissionDueAt: Date | null = null;
  if (assignmentId) {
    const a = await db.assignment.findUnique({ where: { id: assignmentId }, include: { class: true } });
    if (!a) return Response.json({ error: "Not found." }, { status: 404 });
    if (a.class.teacherId !== user.id && user.role !== "ADMIN")
      return Response.json({ error: "Not found." }, { status: 404 });
    classId = a.classId;
  } else if (submissionId) {
    const s = await db.submission.findUnique({
      where: { id: submissionId },
      include: { assignment: true },
    });
    if (!s || s.studentId !== user.id) return Response.json({ error: "Not found." }, { status: 404 });
    submissionDueAt = s.assignment.dueAt;
    if (isSubmissionClosed(submissionDueAt)) return Response.json({ error: SUBMISSION_CLOSED_MESSAGE }, { status: 403 });
     
    if (s.status === "GRADED")
      return Response.json({ error: "This submission has been graded and can no longer be changed." }, { status: 403 });
    if (s.status === "SUBMITTED" || s.status === "LATE") {
      const pastDue = s.assignment.dueAt ? new Date() > s.assignment.dueAt : false;
      if (pastDue)
        return Response.json({ error: "The due date has passed. Unhand before the due date to change files." }, { status: 403 });
      return Response.json({ error: "Unhand your work first before adding or replacing files." }, { status: 403 });
    }
    classId = s.assignment.classId;
  } else if (announcementId) {
    const an = await db.announcement.findUnique({ where: { id: announcementId }, include: { class: true } });
    if (!an) return Response.json({ error: "Not found." }, { status: 404 });
    if (an.class.teacherId !== user.id && user.role !== "ADMIN")
      return Response.json({ error: "Not found." }, { status: 404 });
    classId = an.classId;
  }

  const buffer = Buffer.from(await file.arrayBuffer());

  const contentError = uploadContentError(file.name, buffer);
  if (contentError) return Response.json({ error: contentError }, { status: 422 });

  if (isSubmissionClosed(submissionDueAt)) return Response.json({ error: SUBMISSION_CLOSED_MESSAGE }, { status: 403 });
  const att = await db.attachment.create({
    data: {
      fileUrl: "db://",
      fileName: file.name,
      mimeType: uploadMimeType(file.name),
      sizeBytes: file.size,
      data: buffer.toString("base64"),
      assignmentId: assignmentId ?? null,
      submissionId: submissionId ?? null,
      announcementId: announcementId ?? null,
    },
  });
  return Response.json({ ok: true, id: att.id, fileName: att.fileName, sizeBytes: att.sizeBytes, classId }, { status: 201 });
}

