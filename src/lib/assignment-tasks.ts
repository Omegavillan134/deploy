import { schoolDateKey } from "./calendar-date";

export type TaskState = "assigned" | "missing" | "done";
export type TaskBucket = "earlier" | "no-date" | "this-week" | "next-week" | "later";
export type AssignmentTask = {
  id: string; title: string; classId: string; className: string; dueAt: string | null;
  state: TaskState; submitted?: number; graded?: number; total?: number;
};

const submittedStatuses = new Set(["SUBMITTED", "LATE", "GRADED"]);

export function studentTaskState(status: string | undefined, dueAt: Date | null, now = new Date()): TaskState {
  if (status && submittedStatuses.has(status)) return "done";
  return dueAt && dueAt.getTime() < now.getTime() ? "missing" : "assigned";
}

export function teacherTaskProgress(roster: string[], submissions: { studentId: string; status: string; grade: number | null }[], dueAt: Date | null, now = new Date()) {
  const members = new Set(roster);
  const work = new Map(submissions.filter(s => members.has(s.studentId)).map(s => [s.studentId, s]));
  const total = members.size;
  const submitted = [...work.values()].filter(s => submittedStatuses.has(s.status)).length;
  const graded = [...work.values()].filter(s => s.status === "GRADED" && s.grade !== null).length;
  const state: TaskState = total > 0 && graded === total ? "done"
    : total > submitted && dueAt && dueAt < now ? "missing" : "assigned";
  return { total, submitted, graded, state };
}

export function taskBucket(dueAt: string | null, now = new Date()): TaskBucket {
  if (!dueAt) return "no-date";
  const today = schoolDateKey(now);
  const key = schoolDateKey(new Date(dueAt));
  if (key < today) return "earlier";
  const day = new Date(`${today}T12:00:00+08:00`);
  const weekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const endOfWeek = new Date(day.getTime() + ((7 - weekday) % 7) * 86_400_000);
  if (key <= schoolDateKey(endOfWeek)) return "this-week";
  if (key <= schoolDateKey(new Date(endOfWeek.getTime() + 7 * 86_400_000))) return "next-week";
  return "later";
}
