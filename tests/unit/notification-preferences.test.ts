import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  one: vi.fn(), many: vi.fn(), create: vi.fn(), createMany: vi.fn(), mail: vi.fn(),
}));
vi.mock("@/lib/db", () => ({ db: {
  userSettings: { findUnique: mocks.one, findMany: mocks.many },
  notification: { create: mocks.create, createMany: mocks.createMany },
} }));
vi.mock("@/lib/mailer", () => ({ sendMail: mocks.mail }));
import { notify, notifyMany } from "@/lib/notify";
beforeEach(() => { vi.clearAllMocks(); mocks.one.mockResolvedValue(null); mocks.many.mockResolvedValue([]); });
describe("notification delivery preferences", () => {
  it("keeps notifications enabled for existing users without settings", async () => {
    await notify("u", "Assignment", "Body", "/class", "COURSEWORK");
    expect(mocks.create).toHaveBeenCalledOnce();
  });
  it("suppresses coursework but never account notifications", async () => {
    mocks.one.mockResolvedValue({ courseworkNotifications: false });
    await notify("u", "Assignment", "Body", "/class", "COURSEWORK");
    expect(mocks.create).not.toHaveBeenCalled();
    await notify("u", "Account approved", "Body");
    expect(mocks.create).toHaveBeenCalledOnce();
    expect(mocks.one).toHaveBeenCalledOnce();
  });
  it("excludes opted-out announcement recipients while keeping others", async () => {
    mocks.many.mockResolvedValue([{ userId: "disabled" }]);
    await notifyMany(["enabled", "disabled", "enabled"], "Announcement", "Body", "/class", "ANNOUNCEMENT");
    expect(mocks.many).toHaveBeenCalledWith({ where: { userId: { in: ["enabled", "disabled"] }, announcementNotifications: false }, select: { userId: true } });
    expect(mocks.createMany).toHaveBeenCalledWith({ data: [{ userId: "enabled", title: "Announcement", body: "Body", link: "/class" }] });
  });
  it("does not deliver when every recipient opted out", async () => {
    mocks.many.mockResolvedValue([{ userId: "disabled" }]);
    await notifyMany(["disabled"], "Assignment", "Body", undefined, "COURSEWORK");
    expect(mocks.createMany).not.toHaveBeenCalled();
  });
  it("delivers grade updates only to the inbox even when a legacy email setting is enabled", async () => {
    mocks.one.mockResolvedValue({ courseworkNotifications: true, gradeEmails: true });
    await notify("u", "Grade posted: Assignment", "You scored 90 / 100", "/class", "COURSEWORK");
    expect(mocks.create).toHaveBeenCalledOnce();
    expect(mocks.mail).not.toHaveBeenCalled();
  });
});
