import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  access: vi.fn(), session: vi.fn(), notify: vi.fn(),
  db: {
    $transaction: vi.fn(),
    attachment: { create: vi.fn(), findUnique: vi.fn() },
    material: { create: vi.fn(), findFirst: vi.fn() },
    announcement: { create: vi.fn() },
    enrollment: { findMany: vi.fn() },
  },
}));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/class-access", () => ({ getClassAccess: mocks.access }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.session }));
vi.mock("@/lib/notify", () => ({ notifyMany: mocks.notify }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => ({ ok: true }) }));

import { POST as addMaterial } from "@/app/api/classes/[id]/materials/route";
import { POST as postAnnouncement } from "@/app/api/classes/[id]/announcements/route";
import { GET as download } from "@/app/api/attachments/[id]/route";

const params = { params: Promise.resolve({ id: "class-1" }) };
const request = (fields: Record<string, string>, fileName = "notes.txt") => {
  const form = new FormData();
  for (const [key, value] of Object.entries(fields)) form.set(key, value);
  form.append("files", new File(["Sample class notes"], fileName, { type: "text/plain" }));
  return new Request("http://localhost/api/test", { method: "POST", body: form });
};

beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockResolvedValue({ user: { id: "teacher-1", role: "TEACHER" }, cls: { id: "class-1", name: "Sample class" }, isTeacher: true, isMember: true });
  mocks.session.mockResolvedValue({ id: "student-1", role: "STUDENT" });
  mocks.db.$transaction.mockImplementation(async (run: (db: typeof mocks.db) => Promise<unknown>) => run(mocks.db));
  mocks.db.attachment.create.mockResolvedValue({ id: "attachment-1", fileName: "notes.txt" });
  mocks.db.material.create.mockResolvedValue({ id: "material-1" });
  mocks.db.announcement.create.mockResolvedValue({ id: "announcement-1" });
  mocks.db.enrollment.findMany.mockResolvedValue([{ userId: "student-1" }]);
  mocks.notify.mockResolvedValue(undefined);
});

describe("class uploads without touching a live database", () => {
  it("stores a material file and its download URL in one transaction", async () => {
    const response = await addMaterial(request({ title: "Week 4" }), params);
    expect(response.status).toBe(201);
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.attachment.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fileName: "notes.txt", data: expect.any(String) }) });
    expect(mocks.db.material.create).toHaveBeenCalledWith({ data: expect.objectContaining({ classId: "class-1", title: "Week 4", url: "/api/attachments/attachment-1" }) });
  });
  it("rejects a blocked file before creating any records", async () => {
    expect((await addMaterial(request({ title: "Week 4" }, "run.exe"), params)).status).toBe(422);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it("does not allow a student to upload materials", async () => {
    mocks.access.mockResolvedValue({ user: { id: "student-1", role: "STUDENT" }, cls: { id: "class-1" }, isTeacher: false });
    expect((await addMaterial(request({ title: "Week 4" }), params)).status).toBe(404);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it("keeps existing link materials working", async () => {
    const response = await addMaterial(new Request("http://localhost/api/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: "Slides", kind: "pdf", url: "https://example.com/slides.pdf" }) }), params);
    expect(response.status).toBe(201);
    expect(mocks.db.material.create).toHaveBeenCalledWith({ data: { classId: "class-1", title: "Slides", kind: "pdf", url: "https://example.com/slides.pdf" } });
  });
  it("saves announcement attachments before notifying students", async () => {
    expect((await postAnnouncement(request({ title: "Class update", body: "Please read the attached notes." }), params)).status).toBe(201);
    expect(mocks.db.attachment.create).toHaveBeenCalledWith({ data: expect.objectContaining({ announcementId: "announcement-1", fileName: "notes.txt" }) });
    expect(mocks.notify).toHaveBeenCalledWith(["student-1"], "New announcement in Sample class", "Class update", "/dashboard/classes/class-1", "ANNOUNCEMENT");
  });
  it("rejects bad announcement files before publishing", async () => {
    expect((await postAnnouncement(request({ title: "Class update", body: "Read this." }, "run.exe"), params)).status).toBe(422);
    expect(mocks.db.announcement.create).not.toHaveBeenCalled();
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it("allows an enrolled student to download a material file", async () => {
    mocks.db.attachment.findUnique.mockResolvedValue({ id: "attachment-1", data: Buffer.from("notes").toString("base64"), fileName: "notes.txt", mimeType: "text/plain", assignment: null, announcement: null, submission: null });
    mocks.db.material.findFirst.mockResolvedValue({ classId: "class-1" });
    const response = await download(new Request("http://localhost/api/test"), { params: Promise.resolve({ id: "attachment-1" }) });
    expect(response.status).toBe(200);
    expect(await response.text()).toBe("notes");
    expect(mocks.access).toHaveBeenCalledWith("class-1");
  });
  it("denies material downloads to nonmembers", async () => {
    mocks.db.attachment.findUnique.mockResolvedValue({ id: "attachment-1", data: "bm90ZXM=", assignment: null, announcement: null, submission: null });
    mocks.db.material.findFirst.mockResolvedValue({ classId: "class-1" });
    mocks.access.mockResolvedValue({ isMember: false });
    expect((await download(new Request("http://localhost/api/test"), { params: Promise.resolve({ id: "attachment-1" }) })).status).toBe(404);
  });
});
