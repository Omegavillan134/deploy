import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { isFutureSchoolDateTime, schoolDateTime } from "@/lib/calendar-date";

const mocks = vi.hoisted(() => ({ user: vi.fn(), access: vi.fn(), event: vi.fn(), assignment: vi.fn(), class: vi.fn(), enrollments: vi.fn(), notify: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {
  calendarEvent: { create: mocks.event }, assignment: { create: mocks.assignment }, class: { findUnique: mocks.class }, enrollment: { findMany: mocks.enrollments },
} }));
vi.mock("@/lib/auth/session", () => ({ getSessionUser: mocks.user }));
vi.mock("@/lib/class-access", () => ({ getClassAccess: mocks.access }));
vi.mock("@/lib/notify", () => ({ notifyMany: mocks.notify }));
import { POST as addEvent } from "@/app/api/events/route";
import { POST as addAssignment } from "@/app/api/classes/[id]/assignments/route";

const now = new Date("2026-11-15T10:30:00Z");
const request = (body: object) => new Request("http://localhost/api/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
beforeEach(() => {
  vi.useFakeTimers(); vi.setSystemTime(now); vi.resetAllMocks();
  mocks.user.mockResolvedValue({ id: "teacher-1", role: "TEACHER" });
  mocks.access.mockResolvedValue({ user: { id: "teacher-1" }, cls: { id: "class-1", name: "Class" }, isTeacher: true });
  mocks.event.mockResolvedValue({ id: "event-1" });
  mocks.assignment.mockResolvedValue({ id: "assignment-1", title: "Work", dueAt: null });
  mocks.class.mockResolvedValue({ id: "class-1", teacherId: "teacher-1" });
  mocks.enrollments.mockResolvedValue([]);
});
afterEach(() => { vi.useRealTimers(); });

describe("Philippine date and time validation", () => {
  it("interprets selected times in Manila independently of server timezone", () => {
    expect(schoolDateTime("2026-11-15", "19:00")?.toISOString()).toBe("2026-11-15T11:00:00.000Z");
    expect(schoolDateTime("2026-11-16", "00:00")?.toISOString()).toBe("2026-11-15T16:00:00.000Z");
  });
  it.each(["18:29", "18:30"])("rejects today at %s when it is already 18:30 in Manila", time => {
    expect(isFutureSchoolDateTime("2026-11-15", time, now)).toBe(false);
  });
  it("allows a later time today and tomorrow at midnight", () => {
    expect(isFutureSchoolDateTime("2026-11-15", "18:31", now)).toBe(true);
    expect(isFutureSchoolDateTime("2026-11-16", "00:00", now)).toBe(true);
  });
  it.each([["2026-11-31", "19:00"], ["2026-02-29", "19:00"], ["2026-11-15", "24:00"], ["invalid", "19:00"]])("rejects invalid date/time %s %s", (date, time) => {
    expect(schoolDateTime(date, time)).toBeNull();
  });
});

describe("teacher event creation", () => {
  it("requires a specific class for class events", async () => {
    expect((await addEvent(request({ title: "Meeting", date: "2026-11-16", time: "09:00" }))).status).toBe(400);
    expect(mocks.event).not.toHaveBeenCalled();
  });
  it.each([["2026-11-11", "23:59"], ["2026-11-15", "18:29"], ["2026-11-15", "18:30"]])("rejects past or current event time %s %s", async (date, time) => {
    expect((await addEvent(request({ title: "Meeting", date, time }))).status).toBe(400);
    expect(mocks.event).not.toHaveBeenCalled();
  });
  it("saves a later event today using the Philippine offset", async () => {
    expect((await addEvent(request({ title: "Meeting", date: "2026-11-15", time: "19:00", classId: "class-1" }))).status).toBe(201);
    expect(mocks.event).toHaveBeenCalledWith({ data: expect.objectContaining({ startsAt: new Date("2026-11-15T11:00:00Z") }) });
  });
  it("keeps student authorization and teacher class ownership checks", async () => {
    mocks.user.mockResolvedValue({ id: "student-1", role: "STUDENT" });
    expect((await addEvent(request({ title: "Meeting", date: "2026-11-16" }))).status).toBe(404);
    mocks.user.mockResolvedValue({ id: "teacher-1", role: "TEACHER" });
    mocks.class.mockResolvedValue({ id: "class-1", teacherId: "another-teacher" });
    expect((await addEvent(request({ title: "Meeting", date: "2026-11-16", classId: "class-1" }))).status).toBe(404);
  });
});

describe("assignment deadlines", () => {
  it.each(["2026-11-11T15:59:00Z", "2026-11-15T10:29:00Z", "2026-11-15T10:30:00Z"])("rejects non-future deadline %s", async dueAt => {
    expect((await addAssignment(request({ title: "Work", dueAt }), { params: Promise.resolve({ id: "class-1" }) })).status).toBe(400);
    expect(mocks.assignment).not.toHaveBeenCalled();
    expect(mocks.notify).not.toHaveBeenCalled();
  });
  it.each(["2026-11-15T10:31:00Z", "2026-11-15T16:00:00Z", null])("allows future deadlines or optional no due date: %s", async dueAt => {
    expect((await addAssignment(request({ title: "Work", dueAt }), { params: Promise.resolve({ id: "class-1" }) })).status).toBe(201);
  });
});

describe("school event authorization and admin dates", () => {
  it.each(["TEACHER", "STUDENT"])("prevents %s accounts from creating school events", async role => {
    mocks.user.mockResolvedValue({ id: "account-1", role });
    const response = await addEvent(request({ title: "School event", kind: "SCHOOL_EVENT", date: "2026-11-16", time: "09:00" }));
    expect([403, 404]).toContain(response.status);
    expect(mocks.event).not.toHaveBeenCalled();
  });
  it.each([["2026-11-14", "23:59"], ["2026-11-15", "18:29"], ["2026-11-15", "18:30"]])("also blocks Admin events at past or current times: %s %s", async (date, time) => {
    mocks.user.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
    expect((await addEvent(request({ title: "School event", kind: "SCHOOL_EVENT", date, time }))).status).toBe(400);
    expect(mocks.event).not.toHaveBeenCalled();
  });
  it("allows an Admin to create a future school event", async () => {
    mocks.user.mockResolvedValue({ id: "admin-1", role: "ADMIN" });
    expect((await addEvent(request({ title: "School event", kind: "SCHOOL_EVENT", date: "2026-11-15", time: "18:31" }))).status).toBe(201);
    expect(mocks.event).toHaveBeenCalledWith({ data: expect.objectContaining({ kind: "SCHOOL_EVENT", classId: null, createdById: "admin-1", startsAt: new Date("2026-11-15T10:31:00Z") }) });
  });
});
