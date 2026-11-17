import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { notify } from "@/lib/notify";
import { isSubmissionClosed, SUBMISSION_CLOSED_MESSAGE } from "@/lib/submission-deadline";

const schema = z.object({
  assignmentId: z.string().min(1),
  body: z.string().max(20000).optional(),
   
  action: z.enum(["save", "hand_in", "unhand"]).default("save"),
  prepareFiles: z.boolean().default(false),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT")
    return Response.json({ error: "Not found." }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success)
    return Response.json({ error: "Invalid submission payload." }, { status: 400 });

  const { assignmentId, action } = parsed.data;
  const body = parsed.data.body ?? "";

  const assignment = await db.assignment.findUnique({
    where: { id: assignmentId },
    include: { class: true },
  });
  if (!assignment) return Response.json({ error: "Not found." }, { status: 404 });

  const enrolled = await db.enrollment.findUnique({
    where: { classId_userId: { classId: assignment.classId, userId: user.id } },
  });
  if (!enrolled) return Response.json({ error: "Not found." }, { status: 404 });

  const existing = await db.submission.findUnique({
    where: { assignmentId_studentId: { assignmentId: assignment.id, studentId: user.id } },
  });

   
  if (existing?.status === "GRADED") {
    return Response.json(
      { error: "This submission has been graded and can no longer be changed." },
      { status: 403 }
    );
  }

  const pastDue = isSubmissionClosed(assignment.dueAt);
  if (pastDue) return Response.json({ error: SUBMISSION_CLOSED_MESSAGE }, { status: 403 });

   
  if (action === "unhand") {
    if (!existing)
      return Response.json({ error: "Nothing to unhand." }, { status: 400 });
    if (existing.status !== "SUBMITTED" && existing.status !== "LATE")
      return Response.json({ error: "Only handed-in work can be unhanded." }, { status: 400 });
    if (pastDue)
      return Response.json(
        { error: "The due date has passed. You can no longer unhand this submission." },
        { status: 403 }
      );

    const updated = await db.submission.update({
      where: { id: existing.id },
      data: { status: "DRAFT", handedInAt: null },
    });
    return Response.json({ ok: true, id: updated.id, status: updated.status });
  }

   
  if (action === "hand_in") {
    if (existing && existing.status !== "DRAFT" && existing.status !== "RETURNED") {
      return Response.json(
        { error: "This work is already handed in. Unhand it first if you need to revise (before the due date)." },
        { status: 400 }
      );
    }
    if (!body.trim() && !existing?.body?.trim()) {
      const files = existing ? await db.attachment.count({ where: { submissionId: existing.id } }) : 0;
      if (!files) return Response.json({ error: "Add an answer or attach a file before handing in." }, { status: 400 });
    }

     
    if (isSubmissionClosed(assignment.dueAt)) return Response.json({ error: SUBMISSION_CLOSED_MESSAGE }, { status: 403 });
    const status = "SUBMITTED";
    const now = new Date();

    const submission = existing
      ? await db.submission.update({
          where: { id: existing.id },
          data: {
            body: body.trim() ? body : existing.body,
            status,
            handedInAt: now,
            submittedAt: now,
          },
        })
      : await db.submission.create({
          data: {
            assignmentId: assignment.id,
            studentId: user.id,
            body: body || null,
            status,
            handedInAt: now,
            submittedAt: now,
          },
        });

    await notify(
      assignment.class.teacherId,
      "Submission received",
      `${user.firstName} ${user.lastName} handed in "${assignment.title}"${pastDue ? " (late)" : ""}`,
      `/dashboard/classes/${assignment.classId}/assignments/${assignment.id}`,
      "COURSEWORK"
    );

    return Response.json({ ok: true, id: submission.id, status: submission.status }, { status: 201 });
  }

   
  if (existing && existing.status !== "DRAFT" && existing.status !== "RETURNED") {
    return Response.json(
      {
        error: pastDue
          ? "This work is already handed in and the due date has passed."
          : "This work is already handed in. Unhand it first if you want to make changes.",
      },
      { status: 403 }
    );
  }

  if (!body.trim() && !existing && !parsed.data.prepareFiles)
    return Response.json({ error: "Write something before saving." }, { status: 400 });

  const submission = existing
    ? await db.submission.update({
        where: { id: existing.id },
        data: {
          body: body,
          status: existing.status === "RETURNED" ? "RETURNED" : "DRAFT",
          submittedAt: new Date(),
        },
      })
    : await db.submission.create({
        data: {
          assignmentId: assignment.id,
          studentId: user.id,
          body: body || null,
          status: "DRAFT",
        },
      });

  return Response.json({ ok: true, id: submission.id, status: submission.status }, { status: 201 });
}
