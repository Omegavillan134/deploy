import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { loadStudentGrades } from "@/lib/student-grades";
import GradesPanel from "@/components/dashboard/GradesPanel";
import Icon from "@/components/ui/Icon";

export default async function GradesPage({ searchParams }: { searchParams: Promise<{ classId?: string }> }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role !== "STUDENT") redirect("/dashboard");
  const enrollments = await db.enrollment.findMany({ where: { userId: user.id }, select: { class: { select: { id: true, name: true } } }, orderBy: { joinedAt: "desc" } });
  const classes = enrollments.map(value => value.class);
  const requested = (await searchParams).classId;
  const classId = classes.some(value => value.id === requested) ? requested! : "";
  const initial = await loadStudentGrades(user.id, { classId: classId || undefined });
  return <div className="dash-page dash-screen"><h1 className="dash-title">Recent grades</h1><Link href="/dashboard" className="btn-outline btn-sm self-start !border-forest-700/50 !bg-mint-100 !px-4 !py-2 !font-bold hover:!bg-mint-200"><Icon name="arrow_back" className="text-base" />Back to overview</Link><GradesPanel initial={initial} classes={classes} initialClassId={classId} /></div>;
}
