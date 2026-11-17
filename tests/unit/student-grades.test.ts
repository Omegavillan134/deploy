import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn(), findMany: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { submission: { findMany: mocks.findMany } } }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user }));
import { decodeGradeCursor, loadStudentGrades } from "@/lib/student-grades";
import { GET } from "@/app/api/grades/route";
const row = (id: string) => ({ id, grade: 94, submittedAt: new Date("2026-11-16T00:00:00Z"), assignment: { id: "assignment", title: "Report", points: 100, classId: "class", class: { name: "CS 301" } } });
beforeEach(() => { vi.clearAllMocks(); mocks.user.mockResolvedValue({ id: "student", role: "STUDENT" }); mocks.findMany.mockResolvedValue([row("c"), row("b"), row("a")]); });

describe("student grade list", () => {
  it("limits overview to two grades and provides a stable next cursor", async () => {
    const result = await loadStudentGrades("student", { limit: 2 });
    expect(result.items).toHaveLength(2);
    expect(decodeGradeCursor(result.nextCursor!)).toEqual({ id: "b", date: "2026-11-16T00:00:00.000Z" });
    expect(mocks.findMany).toHaveBeenCalledWith(expect.objectContaining({ take: 3, where: expect.objectContaining({ studentId: "student", status: "GRADED", grade: { not: null }, assignment: { class: { enrollments: { some: { userId: "student" } } } } }) }));
  });
  it("keeps class filters and pagination scoped to the signed-in student", async () => {
    const first = await loadStudentGrades("student", { limit: 2 });
    await loadStudentGrades("student", { classId: "class", limit: 2, cursor: first.nextCursor! });
    expect(mocks.findMany).toHaveBeenLastCalledWith(expect.objectContaining({ orderBy: [{ submittedAt: "desc" }, { id: "desc" }], where: expect.objectContaining({ studentId: "student", assignment: { classId: "class", class: { enrollments: { some: { userId: "student" } } } }, OR: [{ submittedAt: { lt: new Date("2026-11-16T00:00:00Z") } }, { submittedAt: new Date("2026-11-16T00:00:00Z"), id: { lt: "b" } }] }) }));
  });
  it("returns all matching grades in pages and marks the final page", async () => {
    const response = await GET(new Request("http://localhost/api/grades"));
    expect(response.status).toBe(200);
    expect(response.headers.get("Cache-Control")).toBe("private, no-store");
    expect((await response.json()).items).toHaveLength(3);
    expect((await loadStudentGrades("student")).nextCursor).toBeNull();
  });
  it.each([null, { id: "teacher", role: "TEACHER" }, { id: "admin", role: "ADMIN" }])("rejects non-student access", async user => {
    mocks.user.mockResolvedValue(user);
    expect((await GET(new Request("http://localhost/api/grades"))).status).toBe(404);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
  it.each(["userId=someone", "limit=100", "cursor=bad", "classId="])("rejects invalid filters %s", async query => {
    expect((await GET(new Request(`http://localhost/api/grades?${query}`))).status).toBe(400);
    expect(mocks.findMany).not.toHaveBeenCalled();
  });
  it("hides internal errors", async () => {
    mocks.findMany.mockRejectedValue(new Error("secret database details"));
    const response = await GET(new Request("http://localhost/api/grades"));
    expect(response.status).toBe(503);
    expect(await response.text()).not.toContain("secret");
  });
});
