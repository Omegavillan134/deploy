import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import StudentOverview from "@/components/dashboard/StudentOverview";
import TeacherOverview from "@/components/dashboard/TeacherOverview";
import AdminOverview from "@/components/dashboard/AdminOverview";

export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const who = { userId: user.id, firstName: user.firstName, lastName: user.lastName };

  if (user.role === "TEACHER") return <TeacherOverview {...who} />;
  if (user.role === "ADMIN") return <AdminOverview {...who} />;
  return <StudentOverview {...who} />;
}
