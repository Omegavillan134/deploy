import { beforeEach, describe, expect, it, vi } from "vitest";

const mocks = vi.hoisted(() => ({ admins: vi.fn(), account: vi.fn(), deliver: vi.fn(), event: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: {
  user: { findMany: mocks.admins, findUnique: mocks.account },
  notification: { createMany: mocks.deliver }, securityEvent: { create: mocks.event },
} }));
import { notifyTeacherApproval, notifySecurityAlert } from "@/lib/admin-notifications";
import { securityEvent } from "@/lib/audit";

beforeEach(() => {
  vi.resetAllMocks();
  mocks.admins.mockResolvedValue([{ id: "admin-1" }, { id: "admin-2" }]);
  mocks.account.mockResolvedValue({ email: "teacher@example.test" });
  mocks.deliver.mockResolvedValue({ count: 2 });
  mocks.event.mockResolvedValue({ id: "security-1" });
});
const teacher = { id: "teacher-1", firstName: "Sample", lastName: "Teacher", email: "teacher@example.test" };

describe("admin approval and security notifications", () => {
  it("sends teacher approval requests only to approved admins with a Users link", async () => {
    await notifyTeacherApproval(teacher);
    expect(mocks.admins).toHaveBeenCalledWith({ where: { role: "ADMIN", approved: true }, select: { id: true } });
    expect(mocks.deliver).toHaveBeenCalledWith({ skipDuplicates: true, data: [
      expect.objectContaining({ userId: "admin-1", title: "Teacher approval required", link: "/dashboard/admin/users" }),
      expect.objectContaining({ userId: "admin-2", title: "Teacher approval required", link: "/dashboard/admin/users" }),
    ] });
    expect(mocks.deliver.mock.calls[0][0].data[0].body).toContain(teacher.email);
  });
  it("uses stable per-admin IDs to prevent duplicate teacher requests", async () => {
    await notifyTeacherApproval(teacher); await notifyTeacherApproval(teacher);
    expect(mocks.deliver.mock.calls[0][0]).toEqual(mocks.deliver.mock.calls[1][0]);
    const ids = mocks.deliver.mock.calls[0][0].data.map((notice: { id: string }) => notice.id);
    expect(new Set(ids).size).toBe(2);
  });
  it("does nothing when there are no admins", async () => {
    mocks.admins.mockResolvedValue([]);
    await notifyTeacherApproval(teacher);
    expect(mocks.deliver).not.toHaveBeenCalled();
  });
  it.each(["FAILED_LOGIN", "PASSWORD_RESET_REQUESTED", "RATE_LIMITED", "LOGIN_SUCCESS"])("does not flood admins with routine %s events", async type => {
    await notifySecurityAlert(type, { userId: "user", ip: "127.0.0.1" });
    expect(mocks.deliver).not.toHaveBeenCalled();
    expect(mocks.admins).not.toHaveBeenCalled();
  });
  it.each(["ACCOUNT_LOCKED", "OTP_LOCKED"])("links %s alerts to Security without exposing raw event details", async type => {
    await securityEvent(type, { userId: "user-1", ip: "127.0.0.1", detail: "secret-token-value" });
    const notice = mocks.deliver.mock.calls[0][0].data[0];
    expect(notice.link).toBe("/dashboard/admin/security");
    expect(notice.body).toContain("teacher@example.test");
    expect(notice.body).toContain("127.0.0.1");
    expect(notice.body).not.toContain("secret-token-value");
  });
  it("deduplicates each account/IP/type in a 15-minute window", async () => {
    const context = { userId: "user-1", ip: "127.0.0.1" };
    await notifySecurityAlert("ACCOUNT_LOCKED", context, new Date("2026-11-15T10:01:00Z"));
    await notifySecurityAlert("ACCOUNT_LOCKED", context, new Date("2026-11-15T10:10:00Z"));
    await notifySecurityAlert("ACCOUNT_LOCKED", context, new Date("2026-11-15T10:16:00Z"));
    expect(mocks.deliver.mock.calls[0][0].data[0].id).toBe(mocks.deliver.mock.calls[1][0].data[0].id);
    expect(mocks.deliver.mock.calls[2][0].data[0].id).not.toBe(mocks.deliver.mock.calls[1][0].data[0].id);
  });
  it("does not expose an invalid forwarded IP or invent an account email", async () => {
    await notifySecurityAlert("OTP_LOCKED", { ip: "untrusted-header" });
    const body = mocks.deliver.mock.calls[0][0].data[0].body;
    expect(body).toContain("An unrecognized account");
    expect(body).toContain("Not recorded");
    expect(body).not.toContain("untrusted-header");
    expect(mocks.account).not.toHaveBeenCalled();
  });
  it("does not interrupt authentication if alert delivery fails", async () => {
    mocks.deliver.mockRejectedValue(new Error("Database unavailable"));
    await expect(securityEvent("ACCOUNT_LOCKED", { userId: "u", ip: "127.0.0.1" })).resolves.toBeUndefined();
  });
});
