import { describe, expect, it } from "vitest";
import { z } from "zod";
import { requireStudentNumber, studentNumberSchema } from "@/lib/registration-identity";

const schema = z.object({ role: z.enum(["STUDENT", "TEACHER"]), studentNumber: studentNumberSchema }).superRefine(requireStudentNumber);

describe("registration student IDs", () => {
  it.each([undefined, "", "   "])("requires a nonempty ID for a student: %s", studentNumber => {
    expect(schema.safeParse({ role: "STUDENT", studentNumber }).success).toBe(false);
  });
  it("trims an ID without losing leading zeros or dashes", () => {
    expect(schema.parse({ role: "STUDENT", studentNumber: " 0012-3456 " }).studentNumber).toBe("0012-3456");
  });
  it("does not require an ID for teachers", () => {
    expect(schema.safeParse({ role: "TEACHER" }).success).toBe(true);
  });
  it("rejects oversized IDs", () => {
    expect(schema.safeParse({ role: "STUDENT", studentNumber: "x".repeat(41) }).success).toBe(false);
  });
});
