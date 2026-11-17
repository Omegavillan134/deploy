import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: vi.fn(), classes: vi.fn(), enrollments: vi.fn(), assignments: vi.fn(), submissions: vi.fn(), count: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user }));
vi.mock("@/lib/db", () => ({ db: { class: { findMany: mocks.classes }, enrollment: { findMany: mocks.enrollments }, assignment: { findMany: mocks.assignments }, submission: { findMany: mocks.submissions, count: mocks.count } } }));
import ClassesPage from "@/app/dashboard/classes/page";
import TeacherOverview from "@/components/dashboard/TeacherOverview";
import StudentOverview from "@/components/dashboard/StudentOverview";

beforeEach(() => {
  vi.clearAllMocks();
  mocks.classes.mockResolvedValue([]); mocks.enrollments.mockResolvedValue([]); mocks.assignments.mockResolvedValue([]); mocks.submissions.mockResolvedValue([]); mocks.count.mockResolvedValue(0);
});
const studentsOnly = { where: { user: { role: "STUDENT" } } };
describe("student counts exclude teacher and admin enrollments", () => {
  it.each(["TEACHER", "ADMIN"])("filters class card counts for %s", async role => {
    mocks.user.mockResolvedValue({ id: "user-1", role });
    await ClassesPage();
    expect(mocks.classes.mock.calls[0][0].include._count.select.enrollments).toEqual(studentsOnly);
  });
  it("filters class card counts in student view", async () => {
    mocks.user.mockResolvedValue({ id: "student-1", role: "STUDENT" });
    await ClassesPage();
    expect(mocks.enrollments.mock.calls[0][0].include.class.include._count.select.enrollments).toEqual(studentsOnly);
  });
  it("filters teacher overview counts", async () => {
    await TeacherOverview({ userId: "teacher-1", firstName: "Maria", lastName: "Santos" });
    expect(mocks.classes.mock.calls[0][0].include._count.select.enrollments).toEqual(studentsOnly);
  });
  it("filters student overview counts", async () => {
    await StudentOverview({ userId: "student-1", firstName: "Ben", lastName: "Cruz" });
    expect(mocks.enrollments.mock.calls[0][0].include.class.include._count.select.enrollments).toEqual(studentsOnly);
  });
});
