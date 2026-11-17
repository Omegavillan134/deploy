import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ user: vi.fn(), find: vi.fn(), update: vi.fn(), settings: vi.fn(), notification: vi.fn(), mail: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user }));
vi.mock("@/lib/db", () => ({ db: {
  submission: { findUnique: mocks.find, update: mocks.update },
  userSettings: { findUnique: mocks.settings }, notification: { create: mocks.notification },
} }));
vi.mock("@/lib/mailer", () => ({ sendMail: mocks.mail }));
import { PATCH } from "@/app/api/submissions/[id]/route";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "teacher-1", role: "TEACHER" });
  mocks.find.mockResolvedValue({ id: "submission-1", studentId: "student-1", feedback: null,
    assignment: { id: "assignment-1", title: "Project", points: 100, classId: "class-1", class: { teacherId: "teacher-1" } },
  });
  mocks.update.mockResolvedValue({ status: "GRADED" });
  mocks.settings.mockResolvedValue({ courseworkNotifications: true, gradeEmails: true });
});

describe("inbox-only grade delivery", () => {
  it("posts the grade notification without emailing the student", async () => {
    const response = await PATCH(new Request("http://localhost/api/submissions/submission-1", {
      method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action: "grade", grade: 90, feedback: "Good work" }),
    }), { params: Promise.resolve({ id: "submission-1" }) });
    expect(response.status).toBe(200);
    expect(mocks.notification).toHaveBeenCalledWith({ data: expect.objectContaining({ userId: "student-1", title: "Grade posted: Project", body: "You scored 90 / 100 - Good work" }) });
    expect(mocks.mail).not.toHaveBeenCalled();
    expect(mocks.settings).toHaveBeenCalledOnce();
  });
});
