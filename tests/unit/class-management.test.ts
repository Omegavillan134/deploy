import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({
  access: vi.fn(),
  db: {
    enrollment: { deleteMany: vi.fn() },
    announcement: { findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
    assignment: { findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
    material: { findFirst: vi.fn(), update: vi.fn(), delete: vi.fn() },
    attachment: { create: vi.fn(), count: vi.fn(), deleteMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/class-access", () => ({ getClassAccess: mocks.access }));

import { DELETE as membership } from "@/app/api/classes/[id]/members/route";
import { DELETE as remove, PATCH as edit } from "@/app/api/classes/[id]/[kind]/[itemId]/route";

const memberContext = { params: Promise.resolve({ id: "class-1" }) };
const context = (kind = "assignments") => ({ params: Promise.resolve({ id: "class-1", kind, itemId: "item-1" }) });
const json = (body: unknown) => new Request("http://localhost/api/test", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return new Request("http://localhost/api/test", { method: "PATCH", body: data });
};
beforeEach(() => {
  vi.resetAllMocks();
  mocks.access.mockResolvedValue({ user: { id: "teacher-1", role: "TEACHER" }, cls: { id: "class-1", teacherId: "teacher-1" }, isTeacher: true, isMember: true });
  mocks.db.enrollment.deleteMany.mockResolvedValue({ count: 1 });
  for (const model of [mocks.db.announcement, mocks.db.assignment, mocks.db.material]) model.findFirst.mockResolvedValue({ id: "item-1", url: "/api/attachments/old-file", kind: "pdf" });
  mocks.db.$transaction.mockImplementation(async (run: (db: typeof mocks.db) => Promise<unknown>) => run(mocks.db));
});

describe("class membership safeguards", () => {
  it("lets the class teacher remove only the requested student enrollment", async () => {
    expect((await membership(json({ action: "remove", userId: "student-2" }), memberContext)).status).toBe(200);
    expect(mocks.db.enrollment.deleteMany).toHaveBeenCalledWith({ where: { classId: "class-1", userId: "student-2", user: { role: "STUDENT" } } });
    expect(mocks.db.assignment.delete).not.toHaveBeenCalled();
  });
  it("lets students leave only as themselves", async () => {
    mocks.access.mockResolvedValue({ user: { id: "student-1", role: "STUDENT" }, cls: { id: "class-1", teacherId: "teacher-1" }, isTeacher: false, isMember: true });
    expect((await membership(json({ action: "leave" }), memberContext)).status).toBe(200);
    expect(mocks.db.enrollment.deleteMany).toHaveBeenCalledWith({ where: { classId: "class-1", userId: "student-1", user: { role: "STUDENT" } } });
    expect((await membership(json({ action: "remove", userId: "student-2" }), memberContext)).status).toBe(403);
    expect((await membership(json({ action: "leave", userId: "student-2" }), memberContext)).status).toBe(400);
  });
  it("rejects nonmembers and removing the class teacher", async () => {
    expect((await membership(json({ action: "remove", userId: "teacher-1" }), memberContext)).status).toBe(403);
    mocks.access.mockResolvedValue({ user: { id: "outsider" }, cls: { id: "class-1" }, isTeacher: false, isMember: false });
    expect((await membership(json({ action: "leave" }), memberContext)).status).toBe(404);
    expect(mocks.db.enrollment.deleteMany).not.toHaveBeenCalled();
  });
});

describe("teacher content management", () => {
  it("rejects changing a deadline to an elapsed instant", async () => {
    const response = await edit(form({ title: "Work", instructions: "", points: "50", dueAt: new Date(Date.now() - 60000).toISOString() }), context());
    expect(response.status).toBe(400); expect(mocks.db.assignment.update).not.toHaveBeenCalled();
  });
  it("lets a teacher extend an expired deadline", async () => {
    const dueAt = new Date(Date.now() + 86400000).toISOString();
    mocks.db.assignment.findFirst.mockResolvedValue({ id: "item-1", dueAt: new Date(Date.now() - 86400000) });
    expect((await edit(form({ title: "Work", instructions: "", points: "50", dueAt }), context())).status).toBe(200);
    expect(mocks.db.assignment.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ dueAt: new Date(dueAt) }) }));
  });
  it("lets a teacher edit instructions without changing an expired deadline", async () => {
    const dueAt = new Date(Date.now() - 86400000);
    mocks.db.assignment.findFirst.mockResolvedValue({ id: "item-1", dueAt });
    expect((await edit(form({ title: "Work", instructions: "Clarified instructions", points: "50", dueAt: dueAt.toISOString() }), context())).status).toBe(200);
  });
  it.each(["announcements", "assignments", "materials"])("prevents students changing or deleting %s", async kind => {
    mocks.access.mockResolvedValue({ user: { id: "student-1" }, cls: { id: "class-1" }, isTeacher: false });
    expect((await edit(form({ title: "Changed" }), context(kind))).status).toBe(404);
    expect((await remove(json({}), context(kind))).status).toBe(404);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it("checks the item belongs to the authorized class", async () => {
    mocks.db.assignment.findFirst.mockResolvedValue(null);
    expect((await remove(json({}), context())).status).toBe(404);
    expect(mocks.db.assignment.findFirst).toHaveBeenCalledWith({ where: { id: "item-1", classId: "class-1" } });
    expect(mocks.db.assignment.delete).not.toHaveBeenCalled();
  });
  it("validates assignment limits and rejects extra fields", async () => {
    expect((await edit(form({ title: "Test", instructions: "", points: "1001", dueAt: "" }), context())).status).toBe(400);
    expect((await edit(form({ title: "Test", instructions: "", points: "50", dueAt: "", classId: "other" }), context())).status).toBe(400);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it("updates assignment fields without touching submissions", async () => {
    expect((await edit(form({ title: "Updated", instructions: "Do this", points: "50", dueAt: "2026-11-20T10:00:00.000Z" }), context())).status).toBe(200);
    expect(mocks.db.assignment.update).toHaveBeenCalledWith({ where: { id: "item-1", classId: "class-1" }, data: { title: "Updated", instructions: "Do this", points: 50, dueAt: new Date("2026-11-20T10:00:00.000Z") } });
  });
  it("escapes announcement text instead of executing markup", async () => {
    expect((await edit(form({ title: "Update", body: '<script>alert("test")</script>\nHello' }), context("announcements"))).status).toBe(200);
    expect(mocks.db.announcement.update).toHaveBeenCalledWith({ where: { id: "item-1", classId: "class-1" }, data: { title: "Update", body: '&lt;script&gt;alert("test")&lt;/script&gt;<br>Hello' } });
  });
  it("keeps existing material files when only the title changes", async () => {
    expect((await edit(form({ title: "Renamed", source: "file" }), context("materials"))).status).toBe(200);
    expect(mocks.db.material.update).toHaveBeenCalledWith({ where: { id: "item-1", classId: "class-1" }, data: { title: "Renamed", kind: "pdf", url: "/api/attachments/old-file" } });
  });
  it("rejects unsafe material URLs", async () => {
    expect((await edit(form({ title: "Link", source: "link", url: "javascript:alert(1)" }), context("materials"))).status).toBe(400);
    expect(mocks.db.material.update).not.toHaveBeenCalled();
  });
  it("rejects attachment removal from another item", async () => {
    mocks.db.attachment.count.mockResolvedValue(0);
    expect((await edit(form({ title: "Update", body: "Hello", removeAttachments: "someone-elses-file" }), context("announcements"))).status).toBe(400);
    expect(mocks.db.attachment.deleteMany).not.toHaveBeenCalled();
  });
  it.each(["announcements", "assignments", "materials"])("allows authorized deletion of %s", async kind => {
    expect((await remove(json({}), context(kind))).status).toBe(200);
    const model = kind === "announcements" ? mocks.db.announcement : kind === "assignments" ? mocks.db.assignment : mocks.db.material;
    expect(model.delete).toHaveBeenCalledWith({ where: { id: "item-1", classId: "class-1" } });
  });
});
