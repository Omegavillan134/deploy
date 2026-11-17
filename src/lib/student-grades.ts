import { z } from "zod";
import type { Prisma } from "@prisma/client";
import { db } from "./db";
import type { GradePage } from "./grade-types";

const cursorSchema = z.object({ id: z.string().min(1).max(100), date: z.string().datetime() }).strict();
export const gradeQuerySchema = z.object({ classId: z.string().trim().min(1).max(100).optional(), limit: z.coerce.number().int().min(1).max(25).default(25), cursor: z.string().max(512).optional() }).strict();

export function decodeGradeCursor(value: string) {
  try { return cursorSchema.parse(JSON.parse(Buffer.from(value, "base64url").toString("utf8"))); }
  catch { return null; }
}

export async function loadStudentGrades(userId: string, options: { classId?: string; limit?: number; cursor?: string } = {}): Promise<GradePage> {
  const limit = options.limit ?? 25;
  const cursor = options.cursor ? decodeGradeCursor(options.cursor) : null;
  const where: Prisma.SubmissionWhereInput = {
    studentId: userId, status: "GRADED", grade: { not: null },
    assignment: { ...(options.classId ? { classId: options.classId } : {}), class: { enrollments: { some: { userId } } } },
    ...(cursor ? { OR: [{ submittedAt: { lt: new Date(cursor.date) } }, { submittedAt: new Date(cursor.date), id: { lt: cursor.id } }] } : {}),
  };
  const rows = await db.submission.findMany({ where, take: limit + 1, orderBy: [{ submittedAt: "desc" }, { id: "desc" }], select: {
    id: true, grade: true, submittedAt: true,
    assignment: { select: { id: true, title: true, points: true, classId: true, class: { select: { name: true } } } },
  } });
  const page = rows.slice(0, limit);
  const last = page[page.length - 1];
  return { items: page.map(row => ({ id: row.id, assignmentId: row.assignment.id, classId: row.assignment.classId, title: row.assignment.title, className: row.assignment.class.name, grade: row.grade!, points: row.assignment.points })),
    nextCursor: rows.length > limit && last ? Buffer.from(JSON.stringify({ id: last.id, date: last.submittedAt.toISOString() })).toString("base64url") : null,
  };
}
