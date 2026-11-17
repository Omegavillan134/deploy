import { describe, expect, it } from "vitest";
import { groupNotifications, type InboxNotification } from "@/lib/notification-groups";
const notice = (id: string, name = "John Lester Oppus", overrides: Partial<InboxNotification> = {}): InboxNotification => ({
  id, title: "Submission received", body: `${name} submitted "red12345"`,
  link: "/dashboard/classes/class-1/assignments/assignment-1", classId: "class-1",
  createdAt: "2026-11-12T01:30:00Z", readAt: null, ...overrides,
});
describe("teacher submission stacks", () => {
  it("groups the same class and assignment and counts distinct submitters", () => {
    const rows = groupNotifications([notice("a"), notice("b", "Maria Santos")], true);
    expect(rows).toHaveLength(1);
    expect(rows[0].body).toBe('John Lester Oppus and 1 other submitted "red12345"');
    expect(rows[0].ids).toEqual(["a", "b"]);
  });
  it("formats 100 students as one student and 99 others", () => {
    const items = [notice("a"), ...Array.from({ length: 99 }, (_, i) => notice(String(i), `Student ${i}`))];
    expect(groupNotifications(items, true)[0].body).toBe('John Lester Oppus and 99 others submitted "red12345"');
  });
  it("does not count repeat submissions by the same name as other students", () => {
    const rows = groupNotifications([notice("a"), notice("b", "John Lester Oppus", {
      body: 'John Lester Oppus handed in "red12345" (late)',
    })], true);
    expect(rows[0].body).toBe('John Lester Oppus submitted "red12345"');
    expect(rows[0].ids).toHaveLength(2);
  });
  it("keeps different assignments and classes separate even when assignment titles match", () => {
    expect(groupNotifications([
      notice("a"),
      notice("b", "Ben", { link: "/dashboard/classes/class-1/assignments/assignment-2" }),
      notice("c", "Carla", { link: "/dashboard/classes/class-2/assignments/assignment-1", classId: "class-2" }),
    ], true)).toHaveLength(3);
  });
  it("keeps the latest sender and timestamp, and is unread if any member is unread", () => {
    const latest = notice("new", "Maria", { createdAt: "2026-11-12T02:00:00Z", readAt: "2026-11-12T02:10:00Z" });
    const rows = groupNotifications([notice("old"), latest], true);
    expect(rows[0]).toMatchObject({ id: "new", createdAt: latest.createdAt, readAt: null });
    expect(rows[0].body).toBe('Maria and 1 other submitted "red12345"');
  });
  it("leaves student views, other notification types, and malformed entries unchanged", () => {
    expect(groupNotifications([notice("a"), notice("b")], false)).toHaveLength(2);
    const items = [notice("a", "John", { title: "Grade posted" }), notice("b", "John", { body: "Unrecognized message" }), notice("c", "John", { link: null })];
    expect(groupNotifications(items, true).map(n => n.body)).toEqual(items.map(n => n.body));
  });
});
