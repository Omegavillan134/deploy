import { beforeEach, describe, expect, it, vi } from "vitest";
import { classContentVersion } from "@/lib/class-content-version";
const mocks = vi.hoisted(() => ({ access: vi.fn(), find: vi.fn() }));
vi.mock("@/lib/class-access", () => ({ getClassAccess: mocks.access }));
vi.mock("@/lib/db", () => ({ db: { class: { findUnique: mocks.find } } }));
import { GET } from "@/app/api/classes/[id]/version/route";

const snapshot = () => ({
  assignments: [{ id: "assignment-1", title: "Work", instructions: "Instructions", points: 100, dueAt: new Date("2026-11-17T10:00:00Z"), attachments: [{ id: "file-1", fileName: "notes.pdf" }] }],
  announcements: [{ id: "notice-1", title: "Update", body: "Class information", attachments: [] as { id: string; fileName: string }[] }],
  materials: [{ id: "material-1", title: "Reference", kind: "link", url: "https://example.test" }],
  enrollments: [{ userId: "student-1", user: { firstName: "First", lastName: "Last", email: "student@example.test" } }],
});
beforeEach(() => { vi.resetAllMocks(); mocks.access.mockResolvedValue({ user: { id: "student-1" }, cls: { id: "class-1" }, isMember: true }); mocks.find.mockResolvedValue(snapshot()); });
describe("class change detection", () => {
  it("detects new assignments, announcements, and materials", () => {
    const original = classContentVersion(snapshot());
    const data = snapshot(); data.assignments.push({ ...data.assignments[0], id: "assignment-2" });
    expect(classContentVersion(data)).not.toBe(original);
    const notices = snapshot(); notices.announcements.push({ ...notices.announcements[0], id: "notice-2" });
    expect(classContentVersion(notices)).not.toBe(original);
    const materials = snapshot(); materials.materials.push({ ...materials.materials[0], id: "material-2" });
    expect(classContentVersion(materials)).not.toBe(original);
  });
  it("detects edited deadlines and instructions even when item counts do not change", () => {
    const original = classContentVersion(snapshot()); const data = snapshot();
    data.assignments[0].dueAt = new Date("2026-11-18T10:00:00Z"); expect(classContentVersion(data)).not.toBe(original);
    const edited = snapshot(); edited.assignments[0].instructions = "Updated instructions"; expect(classContentVersion(edited)).not.toBe(original);
  });
  it("detects announcement edits, attachments, and removed members", () => {
    const original = classContentVersion(snapshot()); const data = snapshot();
    data.announcements[0].body = "Edited class information"; expect(classContentVersion(data)).not.toBe(original);
    const files = snapshot(); files.assignments[0].attachments.push({ id: "file-2", fileName: "rubric.pdf" }); expect(classContentVersion(files)).not.toBe(original);
    const members = snapshot(); members.enrollments = []; expect(classContentVersion(members)).not.toBe(original);
  });
  it("ignores query ordering so unchanged content does not trigger needless refreshes", () => {
    const data = snapshot(); data.assignments.push({ ...data.assignments[0], id: "assignment-2" });
    const original = classContentVersion(data); data.assignments.reverse(); expect(classContentVersion(data)).toBe(original);
  });
  it("returns only an uncached revision for an enrolled user", async () => {
    const response = await GET(new Request("http://localhost/api/classes/class-1/version"), { params: Promise.resolve({ id: "class-1" }) });
    expect(response.status).toBe(200); expect(await response.json()).toEqual({ version: classContentVersion(snapshot()) });
    expect(response.headers.get("Cache-Control")).toContain("no-store");
  });
  it("does not query class content for a nonmember or signed-out visitor", async () => {
    for (const access of [{ user: null, cls: null, isMember: false }, { user: { id: "outsider" }, cls: { id: "class-1" }, isMember: false }]) {
      mocks.access.mockResolvedValue(access);
      expect((await GET(new Request("http://localhost/api/classes/class-1/version"), { params: Promise.resolve({ id: "class-1" }) })).status).toBe(404);
    }
    expect(mocks.find).not.toHaveBeenCalled();
  });
});
