import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: vi.fn(), classes: vi.fn(), assignments: vi.fn(), redirect: vi.fn((path: string) => { throw new Error(`Redirect: ${path}`); }) }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user }));
vi.mock("@/lib/db", () => ({ db: { class: { findMany: mocks.classes }, assignment: { findMany: mocks.assignments } } }));
vi.mock("next/navigation", () => ({ redirect: mocks.redirect }));
vi.mock("@/components/dashboard/AssignmentTasks", () => ({ default: () => null }));
import Page from "@/app/dashboard/assignments/page";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.user.mockResolvedValue({ id: "student-1", role: "STUDENT" });
  mocks.classes.mockResolvedValue([{ id: "class-1", name: "My class", enrollments: [{ userId: "student-1" }] }]);
  mocks.assignments.mockResolvedValue([{ id: "assignment-1", title: "Work", dueAt: null, classId: "class-1", submissions: [] }]);
});

describe("full assignment view access", () => {
  it("scopes student assignments and submission state to the signed-in student", async () => {
    const page = await Page();
    expect(mocks.assignments.mock.calls[0][0]).toMatchObject({ where: { class: { enrollments: { some: { userId: "student-1" } } } }, select: { submissions: { where: { studentId: "student-1" } } } });
    expect(page.props.items[0]).toMatchObject({ id: "assignment-1", state: "assigned" });
    expect(page.props.items[0]).not.toHaveProperty("submissions");
    expect(page.props.classes[0]).not.toHaveProperty("enrollments");
  });
  it("limits teachers to their own classes", async () => {
    mocks.user.mockResolvedValue({ id: "teacher-1", role: "TEACHER" });
    await Page();
    expect(mocks.assignments.mock.calls[0][0].where).toEqual({ class: { teacherId: "teacher-1" } });
    expect(mocks.classes.mock.calls[0][0].where).toEqual({ teacherId: "teacher-1" });
  });
  it("omits assignments whose class is no longer visible", async () => {
    mocks.classes.mockResolvedValue([]);
    expect((await Page()).props.items).toEqual([]);
  });
  it.each([null, { id: "admin-1", role: "ADMIN" }])("redirects unsupported viewers", async user => {
    mocks.user.mockResolvedValue(user);
    await expect(Page()).rejects.toThrow("Redirect:");
    expect(mocks.assignments).not.toHaveBeenCalled();
  });
});
