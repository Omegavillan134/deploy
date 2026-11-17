import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import AssignmentTasks from "@/components/dashboard/AssignmentTasks";
import { studentTaskState, teacherTaskProgress, type AssignmentTask } from "@/lib/assignment-tasks";

export default async function AssignmentsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  if (user.role === "ADMIN") redirect("/dashboard");
  const teacher = user.role === "TEACHER";
  const scope = teacher ? { teacherId: user.id } : { enrollments: { some: { userId: user.id } } };
  const [classes, assignments] = await Promise.all([
    db.class.findMany({ where: scope, select: { id: true, name: true, enrollments: { where: { user: { role: "STUDENT" } }, select: { userId: true } } }, orderBy: { name: "asc" } }),
    db.assignment.findMany({ where: { class: scope }, select: {
      id: true, title: true, dueAt: true, classId: true,
      submissions: { where: teacher ? {} : { studentId: user.id }, select: { studentId: true, status: true, grade: true } },
    }, orderBy: [{ dueAt: "asc" }, { createdAt: "desc" }] }),
  ]);
  const now = new Date();
  const byClass = new Map(classes.map(c => [c.id, c]));
  const items: AssignmentTask[] = assignments.flatMap(assignment => {
    const classroom = byClass.get(assignment.classId);
    if (!classroom) return [];
    return [{ id: assignment.id, title: assignment.title, classId: assignment.classId, className: classroom.name, dueAt: assignment.dueAt?.toISOString() ?? null,
      ...(teacher ? teacherTaskProgress(classroom.enrollments.map(e => e.userId), assignment.submissions, assignment.dueAt, now)
        : { state: studentTaskState(assignment.submissions[0]?.status, assignment.dueAt, now) }),
    }];
  });
  return <AssignmentTasks items={items} classes={classes.map(({ id, name }) => ({ id, name }))} initialNow={now.toISOString()} teacher={teacher} />;
}
