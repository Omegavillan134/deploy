import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn(), submission: vi.fn(), attachment: vi.fn(), create: vi.fn(), remove: vi.fn() }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user }));
vi.mock("@/lib/class-access", () => ({ getClassAccess: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { submission: { findUnique: mocks.submission }, attachment: { findUnique: mocks.attachment, create: mocks.create, delete: mocks.remove } } }));
import { POST } from "@/app/api/attachments/route";
import { DELETE } from "@/app/api/attachments/[id]/route";

function upload() {
  const data = new FormData(); data.set("submissionId", "submission-1"); data.set("file", new File(["answer"], "answer.txt", { type: "text/plain" }));
  return new Request("http://localhost/api/attachments", { method: "POST", body: data });
}
beforeEach(() => {
  vi.resetAllMocks(); mocks.user.mockResolvedValue({ id: "student-1", role: "STUDENT" });
  mocks.create.mockResolvedValue({ id: "file-1", fileName: "answer.txt", sizeBytes: 6 });
});
describe("submission files after the deadline", () => {
  it.each(["DRAFT", "RETURNED", "SUBMITTED"])("blocks adding and deleting files for %s work", async status => {
    const submission = { studentId: "student-1", status, assignment: { dueAt: new Date(Date.now() - 1000), classId: "class-1" } };
    mocks.submission.mockResolvedValue(submission);
    mocks.attachment.mockResolvedValue({ id: "file-1", submissionId: "submission-1", submission });
    expect((await POST(upload())).status).toBe(403);
    expect((await DELETE(new Request("http://localhost/api/attachments/file-1", { method: "DELETE" }), { params: Promise.resolve({ id: "file-1" }) })).status).toBe(403);
    expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("allows a draft upload after its teacher extends the due time", async () => {
    mocks.submission.mockResolvedValue({ studentId: "student-1", status: "DRAFT", assignment: { dueAt: new Date(Date.now() + 60000), classId: "class-1" } });
    expect((await POST(upload())).status).toBe(201);
    expect(mocks.create).toHaveBeenCalledOnce();
  });
  it("does not reveal another student's file deadline", async () => {
    mocks.submission.mockResolvedValue({ studentId: "someone-else", status: "DRAFT", assignment: { dueAt: new Date(Date.now() - 1000) } });
    expect((await POST(upload())).status).toBe(404);
    expect(mocks.create).not.toHaveBeenCalled();
  });
});
