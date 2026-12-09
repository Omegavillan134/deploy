import Link from "next/link";
import { db } from "@/lib/db";
import Icon from "@/components/ui/Icon";
import { welcomeLine } from "@/lib/greeting";
import OverviewClasses from "./OverviewClasses";
import OverviewDate from "./OverviewDate";
import { RememberLoadingLayout } from "./LoadingLayoutMemory";
import { schoolDateKey } from "@/lib/calendar-date";
import GradesPanel from "./GradesPanel";
import { loadStudentGrades } from "@/lib/student-grades";

export default async function StudentOverview({
  userId,
  firstName,
  lastName,
}: {
  userId: string;
  firstName: string;
  lastName: string;
}) {
  const enrollments = await db.enrollment.findMany({
    where: { userId },
    include: {
      class: {
        include: {
          teacher: true,
          _count: { select: { assignments: true, announcements: true, enrollments: { where: { user: { role: "STUDENT" } } } } },
        },
      },
    },
    orderBy: { joinedAt: "desc" },
  });
  const classIds = enrollments.map((e) => e.classId);

  const [todo, graded, pendingCount, recentAnnouncements] = await Promise.all([
    db.assignment.findMany({
      where: { classId: { in: classIds }, dueAt: { gte: new Date() }, submissions: { none: { studentId: userId, status: { in: ["SUBMITTED", "LATE", "GRADED"] } } } },
      include: { class: { select: { name: true } } }, orderBy: { dueAt: "asc" }, take: 4,
    }),
    loadStudentGrades(userId, { limit: 2 }),
    db.submission.count({ where: { studentId: userId, status: "RETURNED", assignment: { classId: { in: classIds } } } }),
    classIds.length ? db.announcement.findMany({ where: { classId: { in: classIds } }, include: { class: { select: { name: true } } }, orderBy: { createdAt: "desc" }, take: 4 }) : Promise.resolve([]),
  ]);

  return (
    <div className="dash-page dash-screen">
      <RememberLoadingLayout path="/dashboard" counts={{ totalClasses: enrollments.length, classes: Math.min(enrollments.length, 3), primary: todo.length, secondary: graded.items.length, announcements: recentAnnouncements.length }} />
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="dash-title">{welcomeLine(firstName, lastName)}</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <OverviewDate initialDate={schoolDateKey()} />
        </div>
      </div>

      <div className="dash-scroll hide-scrollbar space-y-4">
      <OverviewClasses classes={enrollments.map(({ class: c }) => ({ id: c.id, name: c.name, section: c.section, students: c._count.enrollments, teacher: c.teacher.firstName + " " + c.teacher.lastName }))} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card flex h-64 min-h-0 flex-col overflow-hidden p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-lg font-bold text-forest-900 flex items-center gap-2"><Icon name="pending_actions" className="text-forest-700" /> Due soon</h2>
            <Link href="/dashboard/assignments" aria-label="View all assignments" className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-forest-800 hover:bg-mint-200 hover:underline">View all <Icon name="arrow_forward" className="text-base" /></Link>
          </div>
          {todo.length === 0 ? (
            <div className="flex flex-1 items-center justify-center py-6 text-center"><p className="text-sm text-ink-soft">All caught up. Nothing due.</p></div>
          ) : (
            <ul className="mt-3 min-h-0 flex-1 space-y-2 overflow-y-auto hide-scrollbar overscroll-contain">
              {todo.map((a) => (
                <li key={a.id}>
                  <Link
                    href={`/dashboard/classes/${a.classId}/assignments/${a.id}`}
                    className="block rounded-xl border border-mint-100 p-3.5 hover:border-forest-700/40"
                  >
                    <p className="text-base font-semibold text-ink">{a.title}</p>
                    <p className="text-sm text-ink-soft mt-0.5">
                      {a.class.name} · due{" "}
                      {a.dueAt ? new Date(a.dueAt).toLocaleDateString() : "No due date"} · {a.points} pts
                    </p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          {pendingCount > 0 && (
            <p className="mt-3 text-sm font-semibold text-amber-700">
              {pendingCount} returned for revision. Check your assignments.
            </p>
          )}
        </section>

        <GradesPanel compact initial={graded} classes={enrollments.map(value => ({ id: value.class.id, name: value.class.name }))} />
      </div>

      {recentAnnouncements.length > 0 && (
        <section className="card p-5">
          <h2 className="text-lg font-bold text-forest-900 flex items-center gap-2">
            <Icon name="campaign" className="text-forest-700" /> Latest announcements
          </h2>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2 max-h-56 overflow-y-auto hide-scrollbar overscroll-contain">
            {recentAnnouncements.map((a) => (
              <li key={a.id}>
                <Link
                  href={`/dashboard/classes/${a.classId}`}
                  className="block rounded-xl border border-mint-100 p-3.5 hover:border-forest-700/40"
                >
                  <p className="text-base font-semibold text-ink">{a.title}</p>
                  <p className="text-sm text-ink-soft mt-0.5">
                    {a.class.name} · {new Date(a.createdAt).toLocaleDateString()}
                  </p>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      </div>
    </div>
  );
}
