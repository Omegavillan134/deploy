import { describe, expect, it } from "vitest";
import { studentTaskState, taskBucket, teacherTaskProgress } from "@/lib/assignment-tasks";

const now = new Date("2026-11-18T04:00:00Z");
const past = new Date("2026-11-17T04:00:00Z");
const future = new Date("2026-11-19T04:00:00Z");

describe("student assignment states", () => {
  it.each(["SUBMITTED", "LATE", "GRADED"])("keeps %s work in Done after its deadline", status => {
    expect(studentTaskState(status, past, now)).toBe("done");
  });
  it.each([undefined, "DRAFT", "RETURNED"])("treats %s work as missing only after the deadline", status => {
    expect(studentTaskState(status, past, now)).toBe("missing");
    expect(studentTaskState(status, future, now)).toBe("assigned");
    expect(studentTaskState(status, null, now)).toBe("assigned");
  });
});

describe("teacher assignment progress", () => {
  it("counts only current enrolled students, once per student", () => {
    expect(teacherTaskProgress(["a", "a", "b"], [
      { studentId: "a", status: "GRADED", grade: 0 },
      { studentId: "former", status: "GRADED", grade: 100 },
    ], past, now)).toEqual({ total: 2, submitted: 1, graded: 1, state: "missing" });
  });
  it("keeps submitted work assigned until all students are graded", () => {
    expect(teacherTaskProgress(["a"], [{ studentId: "a", status: "SUBMITTED", grade: null }], past, now).state).toBe("assigned");
    expect(teacherTaskProgress(["a"], [{ studentId: "a", status: "GRADED", grade: 0 }], past, now).state).toBe("done");
  });
  it("does not mark an empty class as missing or done", () => {
    expect(teacherTaskProgress([], [], past, now).state).toBe("assigned");
  });
  it("requires returned work to be resubmitted", () => {
    expect(teacherTaskProgress(["a"], [{ studentId: "a", status: "RETURNED", grade: null }], past, now).state).toBe("missing");
  });
});

describe("school-time deadline groups", () => {
  it("groups no date, past, this week, next week and later", () => {
    expect(taskBucket(null, now)).toBe("no-date");
    expect(taskBucket("2026-11-17T04:00:00Z", now)).toBe("earlier");
    expect(taskBucket("2026-11-22T15:59:00Z", now)).toBe("this-week");
    expect(taskBucket("2026-11-22T16:00:00Z", now)).toBe("next-week");
    expect(taskBucket("2026-11-29T16:00:00Z", now)).toBe("later");
  });
  it("uses Manila midnight rather than the server date", () => {
    expect(taskBucket("2026-11-15T16:00:00Z", new Date("2026-11-15T17:00:00Z"))).toBe("this-week");
  });
  it("handles weeks crossing the year boundary", () => {
    expect(taskBucket("2027-01-03T15:59:00Z", new Date("2026-12-31T04:00:00Z"))).toBe("this-week");
    expect(taskBucket("2027-01-03T16:00:00Z", new Date("2026-12-31T04:00:00Z"))).toBe("next-week");
  });
});
