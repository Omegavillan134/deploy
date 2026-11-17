import { describe, expect, it } from "vitest";
import { assignmentProgress, searchStudents, filterSubmissions } from "@/lib/assignment-progress";

const students = [
  { id: "one", firstName: "Ana", lastName: "Cruz", email: "ana@example.test" },
  { id: "two", firstName: "Ben", lastName: "Reyes", email: "ben@example.test" },
  { id: "three", firstName: "Carla", lastName: "Santos", email: "carla@example.test" },
  { id: "four", firstName: "Daniel", lastName: "Garcia", email: "daniel@example.test" },
];
describe("assignment progress for current student enrollments", () => {
  it("counts submitted and graded work separately and includes drafts among missing work", () => {
    const result = assignmentProgress(students, [
      { studentId: "one", status: "GRADED", grade: 94 },
      { studentId: "two", status: "LATE", grade: null },
      { studentId: "three", status: "DRAFT", grade: null },
      { studentId: "removed-student", status: "GRADED", grade: 90 },
    ]);
    expect(result.total).toBe(4);
    expect(result.submitted.map(s => s.id)).toEqual(["one", "two"]);
    expect(result.graded.map(s => s.id)).toEqual(["one"]);
    expect(result.missing).toEqual([{ ...students[2], draft: true }, { ...students[3], draft: false }]);
  });
  it("counts returned work as handed in and does not count ungraded work as graded", () => {
    const result = assignmentProgress(students, [{ studentId: "one", status: "RETURNED", grade: null }, { studentId: "two", status: "GRADED", grade: null }]);
    expect(result.submitted).toHaveLength(2);
    expect(result.graded).toHaveLength(0);
    expect(result.missing).toHaveLength(2);
  });
  it("does not double-count a student or divide by zero", () => {
    expect(assignmentProgress([students[0], students[0]], []).total).toBe(1);
    expect(assignmentProgress([], [])).toEqual({ total: 0, submitted: [], graded: [], missing: [] });
  });
});
describe("student search", () => {
  it("finds names and email addresses without case or surrounding whitespace", () => {
    expect(searchStudents(students, " ANA CRUZ ")).toEqual([students[0]]);
    expect(searchStudents(students, "@example.test")).toHaveLength(4);
    expect(searchStudents(students, "santos")).toEqual([students[2]]);
    expect(searchStudents(students, "")).toEqual(students);
    expect(searchStudents(students, "Nobody")).toEqual([]);
  });
});
describe("submission grading filters", () => {
  const rows = ["SUBMITTED", "LATE", "GRADED", "RETURNED", "DRAFT"].map((status, id) => ({ id, status }));
  it("defaults to handed-in work that still needs grading, including late work", () => {
    expect(filterSubmissions(rows, "submitted").map(row => row.status)).toEqual(["SUBMITTED", "LATE"]);
  });
  it("separates graded and returned work", () => {
    expect(filterSubmissions(rows, "graded").map(row => row.status)).toEqual(["GRADED"]);
    expect(filterSubmissions(rows, "returned").map(row => row.status)).toEqual(["RETURNED"]);
  });
  it("never shows private drafts in the all-submissions filter", () => {
    expect(filterSubmissions(rows, "all").map(row => row.status)).toEqual(["SUBMITTED", "LATE", "GRADED", "RETURNED"]);
  });
});
