import { z } from "zod";

export const studentNumberSchema = z
  .string()
  .trim()
  .max(40, "Student ID must be 40 characters or fewer")
  .optional();

export function requireStudentNumber(
  value: { role: string; studentNumber?: string },
  context: z.RefinementCtx,
) {
  if (value.role === "STUDENT" && !value.studentNumber?.trim()) {
    context.addIssue({ code: "custom", path: ["studentNumber"], message: "Student ID is required" });
  }
}
