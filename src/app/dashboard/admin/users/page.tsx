import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import UsersClient from "@/components/dashboard/admin/UsersClient";
import { RememberLoadingLayout } from "@/components/dashboard/LoadingLayoutMemory";

export default async function AdminUsersPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (!user || user.role !== "ADMIN") redirect("/dashboard");

  const users = await db.user.findMany({ where: { role: { in: ["STUDENT", "TEACHER"] } }, orderBy: { createdAt: "asc" } });
  const pendingTeachers = users.filter((u) => u.role === "TEACHER" && !u.approved);

  const serialized = users.map((u) => ({
    id: u.id,
    firstName: u.firstName,
    lastName: u.lastName,
    email: u.email,
    studentNumber: u.studentNumber,
    role: u.role as "STUDENT" | "TEACHER" | "ADMIN",
    approved: u.approved,
    createdAt: u.createdAt.toISOString(),
  }));

  return (
    <div className="dash-page dash-screen">
      <RememberLoadingLayout path="/dashboard/admin/users" counts={{ rows: users.length }} />
      <div className="shrink-0">
        <h1 className="dash-title">User management</h1>
      </div>

      {pendingTeachers.length > 0 && (
        <div className="card border-l-4 border-l-amber-500 p-4 shrink-0">
          <p className="text-sm font-bold text-amber-800">
            {pendingTeachers.length} teacher account
            {pendingTeachers.length === 1 ? "" : "s"} awaiting approval
          </p>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col">
        <UsersClient users={serialized} />
      </div>
    </div>
  );
}

