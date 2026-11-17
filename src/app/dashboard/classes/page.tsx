import { redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import CreateClassForm from "@/components/dashboard/CreateClassForm";
import JoinClassForm from "@/components/dashboard/JoinClassForm";
import Icon from "@/components/ui/Icon";
import { RememberLoadingLayout } from "@/components/dashboard/LoadingLayoutMemory";

export default async function ClassesPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const classes =
    user.role === "TEACHER"
      ? await db.class.findMany({
          where: { teacherId: user.id },
          include: {
            _count: { select: { enrollments: { where: { user: { role: "STUDENT" } } }, assignments: true, announcements: true } },
          },
          orderBy: { createdAt: "desc" },
        })
      : user.role === "ADMIN"
        ? await db.class.findMany({
            include: {
              teacher: true,
              _count: { select: { enrollments: { where: { user: { role: "STUDENT" } } }, assignments: true, announcements: true } },
            },
            orderBy: { createdAt: "desc" },
          })
        : (
            await db.enrollment.findMany({
              where: { userId: user.id },
              include: {
                class: {
                  include: {
                    teacher: true,
                    _count: {
                      select: { enrollments: { where: { user: { role: "STUDENT" } } }, assignments: true, announcements: true },
                    },
                  },
                },
              },
              orderBy: { joinedAt: "desc" },
            })
          ).map((e) => e.class);

  const classIds = classes.map((c: { id: string }) => c.id);
  const now = new Date();
  const endOfTomorrow = new Date(now);
  endOfTomorrow.setDate(endOfTomorrow.getDate() + 2);
  endOfTomorrow.setHours(0, 0, 0, 0);

  const dueSoon =
    classIds.length > 0
      ? await db.assignment.findMany({
          where: {
            classId: { in: classIds },
            dueAt: { gte: now, lt: endOfTomorrow },
          },
          orderBy: { dueAt: "asc" },
        })
      : [];

  const dueByClass = new Map<string, typeof dueSoon>();
  for (const a of dueSoon) {
    const list = dueByClass.get(a.classId) ?? [];
    list.push(a);
    dueByClass.set(a.classId, list);
  }

  const few = classes.length > 0 && classes.length <= 3;
  const gridCls = few
    ? "grid gap-4 sm:grid-cols-1 lg:grid-cols-2 xl:grid-cols-3"
    : "grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4";

  return (
    <div className="dash-page dash-screen">
      <RememberLoadingLayout path="/dashboard/classes" counts={{ classes: classes.length }} />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="dash-title">
            {user.role === "ADMIN" ? "All classes" : "My classes"}
          </h1>
        </div>
        {user.role === "STUDENT" && <JoinClassForm />}
        {(user.role === "TEACHER" || user.role === "ADMIN") && <CreateClassForm />}
      </div>

      {classes.length === 0 ? (
        <div className="card p-8 text-center">
          <Icon name="school" className="text-4xl text-forest-700" />
          <p className="mt-3 text-lg font-semibold text-ink">Nothing here yet</p>
        </div>
      ) : (
        <div className={`${gridCls} flex-1 min-h-0 auto-rows-max content-start overflow-y-auto overflow-x-hidden hide-scrollbar overscroll-contain pr-1`}>
          {classes.map((c: any) => {
            const classDue = dueByClass.get(c.id) ?? [];
            return (
              <Link
                key={c.id}
                href={`/dashboard/classes/${c.id}`}
                className="card p-5 hover:shadow-float hover:-translate-y-0.5 transition-all block min-h-[140px]"
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-forest-700">{c.section || "Class"}</p>
                    <h3 className="mt-0.5 text-lg font-bold text-forest-900 leading-snug">{c.name}</h3>
                  </div>
                  {user.role !== "STUDENT" && c.code && (
                    <span className="rounded-lg bg-mint-50 px-2.5 py-1 text-sm font-bold text-forest-800 shrink-0">
                      {c.code}
                    </span>
                  )}
                </div>
                {c.description && few && (
                  <p className="mt-2 text-sm text-ink line-clamp-2">{c.description}</p>
                )}
                <p className="mt-2 text-sm text-ink-soft">
                  {c.teacher ? `${c.teacher.firstName} ${c.teacher.lastName}` : null}
                </p>
                <div className="mt-3 flex flex-wrap gap-2 text-sm">
                  <span className="rounded-lg bg-mint-50 px-2.5 py-1 font-semibold text-forest-800">
                    {c._count?.enrollments ?? 0} students
                  </span>
                  <span className="rounded-lg bg-slate-50 px-2.5 py-1 font-medium text-ink-soft">
                    {c._count?.assignments ?? 0} assignments
                  </span>
                </div>
                {classDue.length > 0 && (
                  <div className="mt-3 rounded-lg bg-amber-50 px-2.5 py-2 text-sm text-amber-900">
                    <p className="font-bold">Due today / tomorrow</p>
                    {classDue.slice(0, 3).map((a) => (
                      <p key={a.id} className="mt-0.5">
                        {a.title}
                        {a.dueAt ? ` · ${new Date(a.dueAt).toLocaleString()}` : ""}
                      </p>
                    ))}
                  </div>
                )}
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}
