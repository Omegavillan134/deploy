import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getClassAccess } from "@/lib/class-access";
import SubmissionForm from "@/components/dashboard/SubmissionForm";
import GradingPanel from "@/components/dashboard/GradingPanel";
import LocalDateTime from "@/components/ui/LocalDateTime";
import Icon from "@/components/ui/Icon";



import AssignmentProgress from "@/components/dashboard/AssignmentProgress";
import ContentActions from "@/components/dashboard/class/ContentActions";
import { isSubmissionClosed } from "@/lib/submission-deadline";
import { RememberLoadingLayout } from "@/components/dashboard/LoadingLayoutMemory";

export default async function AssignmentPage({
  params,
}: {
  params: Promise<{ id: string; aid: string }>;
}) {
  const { user, cls, isTeacher, isMember } = await getClassAccess((await params).id);
  if (!user) redirect("/login");
  if (!cls || !isMember) notFound();

  const assignment = await db.assignment.findUnique({
    where: { id: (await params).aid },
    include: {
      attachments: true,
      submissions: {
        include: { student: true, attachments: true },
        orderBy: { submittedAt: "desc" },
      },
    },
  });
  if (!assignment || assignment.classId !== cls.id) notFound();
  const students = isTeacher ? (await db.enrollment.findMany({
    where: { classId: cls.id, user: { role: "STUDENT" } },
    select: { user: { select: { id: true, firstName: true, lastName: true, email: true } } },
  })).map(enrollment => enrollment.user) : [];

  const mySubmission = user
    ? assignment.submissions.find((s) => s.studentId === user.id)
    : undefined;
  const overdue = isSubmissionClosed(assignment.dueAt);

  const statusBadge = (status: string) => {
    if (status === "GRADED") return "bg-mint-100 text-forest-800";
    if (status === "RETURNED") return "bg-amber-50 text-amber-700";
    if (status === "DRAFT") return "bg-slate-100 text-slate-700";
    if (status === "LATE") return "bg-red-50 text-red-700";
    return "bg-sky-50 text-sky-700";
  };

  return (
    <div className="dash-screen w-full">
      <RememberLoadingLayout path={`/dashboard/classes/${cls.id}/assignments/${assignment.id}`} counts={{ submissions: assignment.submissions.filter(submission => submission.status !== "DRAFT").length, students: students.length }} />

      <Link
        href={`/dashboard/classes/${cls.id}?tab=classwork`}
        className="btn-outline btn-sm self-start shrink-0 !border-forest-700/50 !bg-mint-100 !px-4 !py-2 !font-bold hover:!bg-mint-200"
      >
        <Icon name="arrow_back" className="text-lg" /> Back to classwork
      </Link>

      <div className={`min-h-0 flex-1 ${isTeacher ? "dash-scroll hide-scrollbar flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_22rem] lg:overflow-hidden" : "flex flex-col overflow-hidden"}`}>
      <div className={isTeacher ? "contents lg:block lg:space-y-4 lg:order-1 lg:min-h-0 lg:overflow-y-auto lg:overflow-x-hidden hide-scrollbar lg:overscroll-contain" : "dash-scroll hide-scrollbar min-h-0 flex-1 space-y-4"}>
      <div className="card order-1 shrink-0 p-4 sm:p-6">
        <div className="flex items-start gap-4">
          <span className="icon-chip bg-sky-50 text-sky-600">
            <Icon name="assignment" className=" text-[26px]" />
          </span>
          <div className="flex-1 min-w-0">
            <h1 className="text-2xl font-extrabold text-forest-900 tracking-tight">
              {assignment.title}
            </h1>
            <p className="mt-1.5 text-sm text-ink-soft">
              {cls.name} · due{" "}
              {assignment.dueAt ? <LocalDateTime value={assignment.dueAt} /> : "anytime"} ·{" "}
              {assignment.points} points
              {overdue && (
                <span className="ml-2 inline-flex whitespace-nowrap rounded-full bg-red-50 px-2.5 py-0.5 text-xs font-bold text-red-700">
                  past due
                </span>
              )}
            </p>
          </div>
        </div>
        {isTeacher && <div className="mt-4"><ContentActions classId={cls.id} kind="assignments" item={{ id: assignment.id, title: assignment.title, instructions: assignment.instructions, points: assignment.points, dueAt: assignment.dueAt?.toISOString() ?? null, attachments: assignment.attachments.map(({ id, fileName }) => ({ id, fileName })) }} /></div>}
        {assignment.attachments.length > 0 && (
          <div className="mt-6">
            <p className="mb-2 text-[11px] font-extrabold tracking-widest text-ink-soft">
              FILES FROM TEACHER
            </p>
            <ul className="space-y-2">
              {assignment.attachments.map((f) => (
                <li key={f.id}>
                  <a
                    href={`/api/attachments/${f.id}`}
                    className="flex items-center gap-3 rounded-xl border border-mint-100 px-4 py-3 hover:border-forest-700/40 hover:bg-mint-50/50 transition-all"
                  >
                    <Icon name="download" className=" text-forest-700" />
                    <span className="min-w-0 flex-1 break-words text-sm font-semibold text-ink">
                      {f.fileName}
                    </span>
                    <span className="text-xs text-ink-soft">
                      {(f.sizeBytes / 1024).toFixed(0)} KB
                    </span>
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}
        {assignment.instructions && (
          <div className="mt-6 rounded-xl bg-mint-50/70 p-5 text-sm text-ink leading-relaxed whitespace-pre-wrap">
            {assignment.instructions}
          </div>
        )}
      </div>

      {isTeacher ? (
        <div className="order-3 shrink-0">
        <GradingPanel
          
          points={assignment.points}
          submissions={assignment.submissions
             
            .filter((s) => s.status !== "DRAFT")
            .map((s) => ({
              id: s.id,
              studentName: `${s.student.firstName} ${s.student.lastName}`,
              body: s.body,
              status: s.status,
              grade: s.grade,
              feedback: s.feedback,
              submittedAt: (s.handedInAt ?? s.submittedAt).toISOString(),
              attachments: s.attachments.map((a) => ({ id: a.id, fileName: a.fileName })),
            }))}
        />
        </div>
      ) : (
        <section className="card p-6 sm:p-8">
          <h2 className="font-bold text-forest-900">Your submission</h2>
          {mySubmission && (
            <div className="mt-4 space-y-4">
              <div className="flex items-center gap-3 flex-wrap">
                <span
                  className={`rounded-full px-3 py-1 text-xs font-bold ${statusBadge(mySubmission.status)}`}
                >
                  {mySubmission.status === "DRAFT"
                    ? "draft (not handed in)"
                    : mySubmission.status.replace("_", " ").toLowerCase()}
                </span>
                <span className="text-xs text-ink-soft">
                  {mySubmission.handedInAt ? (
                    <>
                      handed in <LocalDateTime value={mySubmission.handedInAt} />
                    </>
                  ) : (
                    <>
                      last saved <LocalDateTime value={mySubmission.submittedAt} />
                    </>
                  )}
                </span>
              </div>

              { }
              {(mySubmission.status === "SUBMITTED" ||
                mySubmission.status === "LATE" ||
                mySubmission.status === "GRADED") &&
                mySubmission.body && (
                  <div className="rounded-xl border border-mint-100 p-4 text-sm text-ink whitespace-pre-wrap">
                    {mySubmission.body}
                  </div>
                )}

              {(mySubmission.status === "SUBMITTED" ||
                mySubmission.status === "LATE" ||
                mySubmission.status === "GRADED") &&
                mySubmission.attachments.length > 0 && (
                  <ul className="space-y-1.5">
                    {mySubmission.attachments.map((f) => (
                      <li key={f.id}>
                        <a
                          href={`/api/attachments/${f.id}`}
                          className="inline-flex items-center gap-2 rounded-lg bg-mint-100 px-3 py-1.5 text-xs font-bold text-forest-800 hover:bg-mint-200"
                        >
                          <Icon name="download" className=" text-base" /> {f.fileName}
                        </a>
                      </li>
                    ))}
                  </ul>
                )}

              {mySubmission.status === "GRADED" && (
                <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                  <section className="rounded-xl border border-mint-200 bg-mint-50 p-5" aria-label="Your grade">
                    <h3 className="text-sm font-bold text-forest-900">Grade</h3>
                    <p className="mt-3 text-3xl font-extrabold text-forest-800">
                      {mySubmission.grade}
                      <span className="text-base text-ink-soft"> / {assignment.points}</span>
                    </p>
                  </section>
                  <section className="rounded-xl border border-mint-200 bg-white p-5" aria-label="Teacher comments">
                    <h3 className="text-sm font-bold text-forest-900">Teacher comments</h3>
                    <p className="mt-3 whitespace-pre-wrap text-sm text-ink">{mySubmission.feedback || "No comments yet."}</p>
                  </section>
                </div>
              )}

              {mySubmission.status === "RETURNED" && mySubmission.feedback && (
                <div className="rounded-xl bg-amber-50 p-4 text-sm text-amber-800">
                  <p className="font-bold">Returned for revision</p>
                  <h3 className="mt-3 font-bold">Teacher comments</h3>
                  <p className="mt-1 whitespace-pre-wrap">{mySubmission.feedback}</p>
                </div>
              )}
            </div>
          )}

          <div className="mt-4">
            <SubmissionForm
              assignmentId={assignment.id}
              existingBody={mySubmission?.body ?? ""}
              existingFiles={
                mySubmission?.attachments.map((a) => ({ id: a.id, fileName: a.fileName })) ?? []
              }
              submissionId={mySubmission?.id ?? null}
              status={mySubmission?.status ?? null}
              dueAt={assignment.dueAt?.toISOString() ?? null}
            />
          </div>
        </section>
      )}
      </div>
      {isTeacher && <AssignmentProgress students={students} overdue={!!overdue} submissions={assignment.submissions.map(s => ({ studentId: s.studentId, status: s.status, grade: s.grade }))} />}
      </div>
    </div>
  );
}
