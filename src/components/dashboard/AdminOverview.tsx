import { db } from "@/lib/db";
import Icon from "@/components/ui/Icon";
import { welcomeLine } from "@/lib/greeting";
import { schoolDateKey } from "@/lib/calendar-date";
import OverviewDate from "./OverviewDate";
import AccountCard from "./admin/AccountCard";
import { RememberLoadingLayout } from "./LoadingLayoutMemory";

export default async function AdminOverview({
  firstName = "Admin",
  lastName = "",
}: {
  userId?: string;
  firstName?: string;
  lastName?: string;
}) {
  const [students, teachers, classes, submissions, users] = await Promise.all([
    db.user.count({ where: { role: "STUDENT" } }),
    db.user.count({ where: { role: "TEACHER" } }),
    db.class.count(),
    db.submission.count(),
    db.user.findMany({
      where: { role: { in: ["STUDENT", "TEACHER"] } },
      take: 12,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        firstName: true,
        lastName: true,
        email: true,
        studentNumber: true,
        role: true,
        createdAt: true,
      },
    }),
  ]);

  const stats = [
    { label: "Students", value: students, icon: "school" },
    { label: "Teachers", value: teachers, icon: "co_present" },
    { label: "Classes", value: classes, icon: "groups" },
    { label: "Submissions", value: submissions, icon: "assignment" },
  ];

  return (
    <div className="dash-page dash-screen">
      <RememberLoadingLayout path="/dashboard" counts={{ totalClasses: classes, rows: users.length }} />
      <div className="flex shrink-0 flex-wrap items-center justify-between gap-3">
        <h1 className="dash-title">{welcomeLine(firstName, lastName)}</h1>
        <OverviewDate initialDate={schoolDateKey()} />
      </div>
      <div className="admin-stats grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className="card p-2 sm:p-4 text-center">
            <Icon name={String(s.icon)} className="text-forest-700" />
            <p className="mt-1 text-xl sm:text-2xl font-extrabold text-forest-900">{s.value}</p>
            <p className="text-[11px] sm:text-sm text-ink-soft">{s.label}</p>
          </div>
        ))}
      </div>
      <section className="card p-3 sm:p-5 flex flex-1 flex-col min-h-0 overflow-hidden">
        <h2 className="font-bold text-forest-900 shrink-0">Newest accounts</h2>
        <div className="mt-3 min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain hide-scrollbar" tabIndex={0} role="region" aria-label="Newest accounts">
          {users.length ? <ul className="grid min-w-0 grid-cols-1 gap-3">
            {users.map(user => <li key={user.id} className="min-w-0"><AccountCard user={user} /></li>)}
          </ul> : <div className="grid h-full place-items-center p-6 text-center"><p className="text-sm text-ink-soft">No student or teacher accounts yet.</p></div>}
        </div>
      </section>
    </div>
  );
}


