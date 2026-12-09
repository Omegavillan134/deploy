import Link from "next/link";
import { db } from "@/lib/db";
import Icon from "@/components/ui/Icon";
import { welcomeLine } from "@/lib/greeting";
import OverviewClasses from "./OverviewClasses";
import OverviewDate from "./OverviewDate";
import { RememberLoadingLayout } from "./LoadingLayoutMemory";
import { schoolDateKey } from "@/lib/calendar-date";

export default async function TeacherOverview({ userId, firstName, lastName }: { userId: string; firstName: string; lastName: string }) {
  const classes = await db.class.findMany({ where: { teacherId: userId },
    include: { _count: { select: { enrollments: { where: { user: { role: "STUDENT" } } } } } }, orderBy: { createdAt: "desc" },
  });
  const classIds = classes.map(c => c.id);
  const [recentSubs, dueSoon] = await Promise.all([
    classIds.length ? db.submission.findMany({
      where: { assignment: { classId: { in: classIds } }, status: { in: ["SUBMITTED", "LATE"] } },
      include: { student: true, assignment: { include: { class: true } } }, orderBy: { submittedAt: "desc" }, take: 6,
    }) : Promise.resolve([]),
    db.assignment.findMany({ where: { classId: { in: classIds }, dueAt: { gte: new Date() } }, include: { class: { select: { name: true } } }, orderBy: { dueAt: "asc" }, take: 4 }),
  ]);
  return <div className="dash-page dash-screen">
    <RememberLoadingLayout path="/dashboard" counts={{ totalClasses: classes.length, classes: Math.min(classes.length, 3), primary: dueSoon.length, secondary: recentSubs.length, announcements: 0 }} />
    <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
      <h1 className="dash-title">{welcomeLine(firstName, lastName)}</h1>
      <div className="flex flex-wrap items-center gap-3"><OverviewDate initialDate={schoolDateKey()} /></div>
    </div>
    <div className="dash-scroll hide-scrollbar space-y-4">
      <OverviewClasses classes={classes.map(c => ({ id: c.id, name: c.name, section: c.section, students: c._count.enrollments }))} />
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="card min-w-0 p-4 sm:p-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="flex items-center gap-2 text-lg font-bold text-forest-900"><Icon name="pending_actions" className="text-forest-700" /> Upcoming deadlines</h2>
            <Link href="/dashboard/assignments" aria-label="View all assignments" className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-forest-800 hover:bg-mint-200 hover:underline">View all <Icon name="arrow_forward" className="text-base" /></Link>
          </div>
          {dueSoon.length ? <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto hide-scrollbar overscroll-contain">{dueSoon.map(a => <li key={a.id}>
            <Link href={`/dashboard/classes/${a.classId}/assignments/${a.id}`} className="block rounded-xl border border-mint-100 p-3.5 hover:border-forest-700/40">
              <h3 className="text-sm font-semibold text-ink">{a.title}</h3><p className="mt-1 text-xs text-ink-soft">{a.class.name} · {a.dueAt?.toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", hour: "numeric", minute: "2-digit" })}</p>
            </Link>
          </li>)}</ul> : <p className="mt-3 text-sm text-ink-soft">No upcoming deadlines.</p>}
        </section>
        <section className="card min-w-0 p-4 sm:p-5">
          <h2 className="flex items-center gap-2 text-lg font-bold text-forest-900"><Icon name="grading" className="text-forest-700" /> Needs grading</h2>
          {recentSubs.length ? <ul className="mt-3 max-h-72 space-y-2 overflow-y-auto hide-scrollbar overscroll-contain">{recentSubs.map(s => <li key={s.id}>
            <Link href={`/dashboard/classes/${s.assignment.classId}/assignments/${s.assignment.id}`} className="block rounded-xl border border-mint-100 p-3.5 hover:border-forest-700/40">
              <h3 className="text-sm font-semibold text-ink">{s.student.firstName} {s.student.lastName}</h3><p className="mt-1 text-xs text-ink-soft">{s.assignment.title} · {s.assignment.class.name}{s.status === "LATE" ? " · late" : ""}</p>
            </Link>
          </li>)}</ul> : <p className="mt-3 text-sm text-ink-soft">No submissions to grade.</p>}
        </section>
      </div>
    </div>
  </div>;
}
