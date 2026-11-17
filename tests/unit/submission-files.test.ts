import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  user: vi.fn(), notify: vi.fn(), assignment: vi.fn(), enrollment: vi.fn(), existing: vi.fn(), create: vi.fn(), update: vi.fn(), files: vi.fn(),
}));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user }));
vi.mock("@/lib/notify", () => ({ notify: mocks.notify }));
vi.mock("@/lib/db", () => ({ db: {
  assignment: { findUnique: mocks.assignment }, enrollment: { findUnique: mocks.enrollment },
  submission: { findUnique: mocks.existing, create: mocks.create, update: mocks.update }, attachment: { count: mocks.files },
} }));
import { POST } from "@/app/api/submissions/route";

const request = (body: object) => new Request("http://localhost/api/submissions", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ assignmentId: "assignment-1", ...body }) });
beforeEach(() => {
  vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "student-1", role: "STUDENT", firstName: "First", lastName: "Last" });
  mocks.assignment.mockResolvedValue({ id: "assignment-1", classId: "class-1", dueAt: null, title: "Work", class: { teacherId: "teacher-1" } });
  mocks.enrollment.mockResolvedValue({ id: "enrolled" });
  mocks.existing.mockResolvedValue(null);
  mocks.create.mockResolvedValue({ id: "submission-1", status: "DRAFT" });
  mocks.update.mockResolvedValue({ id: "submission-1", status: "SUBMITTED" });
  mocks.files.mockResolvedValue(0);
});

describe("file-only submission preparation", () => {
  it("allows an empty private draft only when preparing an upload", async () => {
    expect((await POST(request({ action: "save", body: "", prepareFiles: true }))).status).toBe(201);
    expect(mocks.create).toHaveBeenCalledWith({ data: expect.objectContaining({ status: "DRAFT", body: null }) });
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("rejects a new blank draft without an upload request", async () => {
    expect((await POST(request({ action: "save", body: " " }))).status).toBe(400);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("does not accept empty hand-ins even with an upload flag", async () => {
    expect((await POST(request({ action: "hand_in", body: "", prepareFiles: true }))).status).toBe(400);
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("requires files to exist before a file-only draft can be handed in", async () => {
    mocks.existing.mockResolvedValue({ id: "submission-1", status: "DRAFT", body: null });
    expect((await POST(request({ action: "hand_in" }))).status).toBe(400);
    mocks.files.mockResolvedValue(1);
    expect((await POST(request({ action: "hand_in" }))).status).toBe(201);
    expect(mocks.files).toHaveBeenCalledWith({ where: { submissionId: "submission-1" } });
    expect(mocks.notify).toHaveBeenCalledTimes(1);
  });
  it("keeps enrollment checks in place for upload preparation", async () => {
    mocks.enrollment.mockResolvedValue(null);
    expect((await POST(request({ action: "save", prepareFiles: true }))).status).toBe(404);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("keeps handed-in and graded submissions locked", async () => {
    for (const status of ["SUBMITTED", "LATE", "GRADED"]) {
      mocks.existing.mockResolvedValue({ id: "submission-1", status, body: "Answer" });
      expect((await POST(request({ action: "save", prepareFiles: true }))).status).toBe(403);
    }
    expect(mocks.update).not.toHaveBeenCalled();
  });
});

describe("submission deadline enforcement", () => {
  const deadline = () => new Date(Date.now() - 1000);
  const assigned = (dueAt: Date) => ({ id: "assignment-1", classId: "class-1", dueAt, title: "Work", class: { teacherId: "teacher-1" } });
  it.each(["save", "hand_in", "unhand"])("blocks %s after the due time without writing or notifying", async action => {
    mocks.assignment.mockResolvedValue(assigned(deadline()));
    mocks.existing.mockResolvedValue({ id: "submission-1", status: "DRAFT", body: "Answer" });
    expect((await POST(request({ action, body: "Answer", prepareFiles: true }))).status).toBe(403);
    expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("keeps returned work closed until the teacher extends the deadline", async () => {
    mocks.assignment.mockResolvedValue(assigned(deadline()));
    mocks.existing.mockResolvedValue({ id: "submission-1", status: "RETURNED", body: "Answer" });
    expect((await POST(request({ action: "hand_in", body: "Revised answer" }))).status).toBe(403);
    mocks.assignment.mockResolvedValue(assigned(new Date(Date.now() + 86400000)));
    expect((await POST(request({ action: "hand_in", body: "Revised answer" }))).status).toBe(201);
    expect(mocks.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: "SUBMITTED" }) }));
  });
  it("rechecks the deadline after verifying file-only content", async () => {
    const closesAt = new Date(Date.now() + 60000);
    mocks.assignment.mockResolvedValue(assigned(closesAt));
    mocks.existing.mockResolvedValue({ id: "submission-1", status: "DRAFT", body: null });
    const clock = vi.spyOn(Date, "now").mockReturnValue(closesAt.getTime() - 1);
    mocks.files.mockImplementation(async () => { clock.mockReturnValue(closesAt.getTime()); return 1; });
    try {
      expect((await POST(request({ action: "hand_in" }))).status).toBe(403);
      expect(mocks.update).not.toHaveBeenCalled(); expect(mocks.notify).not.toHaveBeenCalled();
    } finally { clock.mockRestore(); }
  });
});
