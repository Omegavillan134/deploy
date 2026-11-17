import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({
  access: vi.fn(), current: vi.fn(), clear: vi.fn(), verify: vi.fn(), hash: vi.fn(), breached: vi.fn(), limit: vi.fn(),
  db: {
    userSettings: { upsert: vi.fn() },
    user: { findUnique: vi.fn(), updateMany: vi.fn() },
    authSession: { deleteMany: vi.fn(), findFirst: vi.fn() },
    device: { updateMany: vi.fn() }, otpCode: { updateMany: vi.fn() },
    $transaction: vi.fn(),
  },
}));
vi.mock("@/lib/db", () => ({ db: mocks.db }));
vi.mock("@/lib/settings-access", () => ({ settingsAccess: mocks.access }));
vi.mock("@/lib/auth/session", () => ({ currentSession: mocks.current, clearSessionCookie: mocks.clear }));
vi.mock("@/lib/password", () => ({ verifyPassword: mocks.verify, hashPassword: mocks.hash }));
vi.mock("@/lib/breach", () => ({ isBreachedPassword: mocks.breached }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.limit }));
import { PATCH as preferences } from "@/app/api/settings/preferences/route";
import { PATCH as profile } from "@/app/api/settings/profile/route";
import { POST as password } from "@/app/api/settings/password/route";
import { POST as security } from "@/app/api/settings/security/route";
import { defaultSettings, normalizeSettings, preferencesSchema, resolveTheme, observeSystemTheme } from "@/lib/settings";
const req = (body: object) => new Request("http://localhost/api/settings", {
  method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
});
const credentials = { currentPassword: "OldPassword12", newPassword: "NewPassword34", confirmPassword: "NewPassword34" };
beforeEach(() => {
  vi.clearAllMocks();
  mocks.access.mockResolvedValue({ id: "user-1" });
  mocks.current.mockResolvedValue({ id: "current", userId: "user-1", deviceId: "current-device" });
  mocks.verify.mockResolvedValue(true); mocks.hash.mockReturnValue("new-hash"); mocks.breached.mockResolvedValue(false);
  mocks.limit.mockReturnValue({ ok: true, retryAfterSec: 0 });
  mocks.db.user.findUnique.mockResolvedValue({ passwordHash: "old-hash" });
  mocks.db.user.updateMany.mockResolvedValue({ count: 1 });
  mocks.db.authSession.deleteMany.mockResolvedValue({ count: 1 });
  mocks.db.authSession.findFirst.mockResolvedValue({ id: "current" });
  mocks.db.device.updateMany.mockResolvedValue({ count: 1 });
  mocks.db.otpCode.updateMany.mockResolvedValue({ count: 1 });
  mocks.db.userSettings.upsert.mockResolvedValue({ userId: "user-1", ...defaultSettings });
  mocks.db.$transaction.mockImplementation(async (run: (tx: typeof mocks.db) => Promise<unknown>) => run(mocks.db));
});
describe("fixed account identity and preferences", () => {
  it("keeps existing-account defaults and normalizes unknown text sizes", () => {
    expect(normalizeSettings(null)).toEqual(defaultSettings);
    expect(normalizeSettings({ textSize: "unknown" }).textSize).toBe("standard");
  });
  it("keeps database-only fields out of saved preference payloads", () => {
    const record = { userId: "user-1", ...defaultSettings, gradeEmails: false };
    const normalized = normalizeSettings(record);
    expect(preferencesSchema.safeParse(normalized).success).toBe(true);
    expect(normalized).not.toHaveProperty("userId");
    expect(normalized).not.toHaveProperty("gradeEmails");
  });
  it("follows the device in System mode and keeps explicit themes fixed", () => {
    expect(resolveTheme("system", true)).toBe("dark");
    expect(resolveTheme("system", false)).toBe("light");
    expect(resolveTheme("light", true)).toBe("light");
    expect(resolveTheme("dark", false)).toBe("dark");
  });
  it("defaults to System and rejects unsupported theme values", () => {
    expect(normalizeSettings(null).theme).toBe("system");
    expect(normalizeSettings({ theme: "unknown" }).theme).toBe("system");
    expect(preferencesSchema.safeParse({ ...defaultSettings, theme: "sepia" }).success).toBe(false);
    expect(preferencesSchema.parse({ ...defaultSettings, theme: "dark" }).theme).toBe("dark");
  });
  it("updates System mode immediately when device colors change and removes its listener", () => {
    let listener = () => {};
    const media = { matches: false,
      addEventListener: vi.fn((_event: "change", callback: () => void) => { listener = callback; }),
      removeEventListener: vi.fn(),
    };
    const change = vi.fn();
    const stop = observeSystemTheme(media, change);
    expect(change).toHaveBeenLastCalledWith(false);
    media.matches = true; listener();
    expect(change).toHaveBeenLastCalledWith(true);
    media.matches = false; listener();
    expect(change).toHaveBeenLastCalledWith(false);
    stop(); expect(media.removeEventListener).toHaveBeenCalledWith("change", listener);
  });
  it("rejects all profile changes", async () => {
    expect((await profile(req({ firstName: "Changed" }))).status).toBe(403);
    expect(mocks.db.user.updateMany).not.toHaveBeenCalled();
  });
  it("saves preferences to the signed-in account only", async () => {
    const data = { ...defaultSettings, textSize: "large", theme: "dark" };
    mocks.db.userSettings.upsert.mockResolvedValue({ userId: "user-1", ...data });
    const response = await preferences(req(data));
    expect(response.status).toBe(200);
    expect((await response.json()).settings.theme).toBe("dark");
    expect(mocks.db.userSettings.upsert).toHaveBeenCalledWith({
      where: { userId: "user-1" }, create: { userId: "user-1", ...data }, update: data,
    });
  });
  it.each([{ ...defaultSettings, userId: "other" }, { ...defaultSettings, textSize: "huge" }, { ...defaultSettings, gradeEmails: true }])(
    "rejects unsupported preference updates", async body => {
      expect((await preferences(req(body))).status).toBe(400);
      expect(mocks.db.userSettings.upsert).not.toHaveBeenCalled();
    });
  it("does not report success when preference persistence fails", async () => {
    mocks.db.userSettings.upsert.mockRejectedValue(new Error("Database unavailable"));
    await expect(preferences(req(defaultSettings))).rejects.toThrow("Database unavailable");
  });
});
describe("one-time student ID", () => {
  it("adds a missing ID to the current student only and preserves leading zeros", async () => {
    mocks.access.mockResolvedValue({ id: "user-1", role: "STUDENT", studentNumber: null });
    const response = await profile(req({ studentNumber: " 00123456 " }));
    expect(response.status).toBe(200);
    expect(mocks.db.user.updateMany).toHaveBeenCalledWith({
      where: { id: "user-1", role: "STUDENT", OR: [{ studentNumber: null }, { studentNumber: "" }] }, data: { studentNumber: "00123456" },
    });
  });
  it("never changes an existing ID", async () => {
    mocks.access.mockResolvedValue({ id: "user-1", role: "STUDENT", studentNumber: "old-id" });
    expect((await profile(req({ studentNumber: "new-id" }))).status).toBe(403);
    expect(mocks.db.user.updateMany).not.toHaveBeenCalled();
  });
  it.each([{ studentNumber: "" }, { studentNumber: "   " }, { studentNumber: "x".repeat(41) }, { studentNumber: "valid", userId: "other" }, { studentNumber: "valid", firstName: "Changed" }])("rejects invalid IDs and other profile changes", async body => {
    mocks.access.mockResolvedValue({ id: "user-1", role: "STUDENT", studentNumber: null });
    expect((await profile(req(body))).status).toBe(400);
    expect(mocks.db.user.updateMany).not.toHaveBeenCalled();
  });
  it("blocks duplicate or simultaneous updates without exposing database details", async () => {
    mocks.access.mockResolvedValue({ id: "user-1", role: "STUDENT", studentNumber: null });
    mocks.db.user.updateMany.mockResolvedValueOnce({ count: 0 });
    expect((await profile(req({ studentNumber: "new-id" }))).status).toBe(409);
    mocks.db.user.updateMany.mockRejectedValueOnce({ code: "P2002", message: "private database values" });
    const response = await profile(req({ studentNumber: "new-id" }));
    expect(response.status).toBe(409); expect(await response.text()).not.toContain("private database");
  });
  it.each(["TEACHER", "ADMIN"])("does not add a student ID to a %s account", async role => {
    mocks.access.mockResolvedValue({ id: "user-1", role, studentNumber: null });
    expect((await profile(req({ studentNumber: "new-id" }))).status).toBe(403);
    expect(mocks.db.user.updateMany).not.toHaveBeenCalled();
  });
});

describe("password changes", () => {
  it("keeps the current session and device while revoking other sessions, trust, and unused codes", async () => {
    const response = await password(req(credentials));
    expect(response.status).toBe(200);
    expect(mocks.db.$transaction).toHaveBeenCalledOnce();
    expect(mocks.db.user.updateMany).toHaveBeenCalledWith({ where: { id: "user-1", passwordHash: "old-hash" }, data: { passwordHash: "new-hash" } });
    expect(mocks.db.authSession.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1", id: { not: "current" } } });
    expect(mocks.db.device.updateMany).toHaveBeenCalledWith({ where: { userId: "user-1", id: { not: "current-device" } }, data: { trusted: false } });
    expect(mocks.db.otpCode.updateMany).toHaveBeenCalledWith({ where: { userId: "user-1", consumedAt: null }, data: { consumedAt: expect.any(Date) } });
    expect(mocks.clear).not.toHaveBeenCalled();
    expect(await response.json()).toEqual({ ok: true, signedOut: false });
  });
  it("does not grant trust when the current session has no remembered device", async () => {
    mocks.current.mockResolvedValue({ id: "current", userId: "user-1", deviceId: null });
    expect((await password(req(credentials))).status).toBe(200);
    expect(mocks.db.device.updateMany).toHaveBeenCalledWith({ where: { userId: "user-1" }, data: { trusted: false } });
  });
  it.each([null, { id: "foreign", userId: "someone-else" }])("requires a current session owned by the account", async current => {
    mocks.current.mockResolvedValue(current);
    expect((await password(req(credentials))).status).toBe(401);
    expect(mocks.verify).not.toHaveBeenCalled();
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it("does not change a password when the current session has expired or ended", async () => {
    mocks.db.authSession.findFirst.mockResolvedValue(null);
    expect((await password(req(credentials))).status).toBe(401);
    expect(mocks.db.authSession.findFirst).toHaveBeenCalledWith({ where: { id: "current", userId: "user-1", expiresAt: { gt: expect.any(Date) } }, select: { id: true } });
    expect(mocks.db.user.updateMany).not.toHaveBeenCalled();
    expect(mocks.db.authSession.deleteMany).not.toHaveBeenCalled();
  });
  it("does not change anything for an incorrect current password", async () => {
    mocks.verify.mockResolvedValue(false);
    expect((await password(req(credentials))).status).toBe(400);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it.each([
    { ...credentials, confirmPassword: "Mismatch12" },
    { ...credentials, newPassword: "short", confirmPassword: "short" },
    { ...credentials, newPassword: "lowercaseonly", confirmPassword: "lowercaseonly" },
    { ...credentials, newPassword: credentials.currentPassword, confirmPassword: credentials.currentPassword },
  ])("validates password policy and confirmation", async body => {
    expect((await password(req(body))).status).toBe(400);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it("rejects breached passwords", async () => {
    mocks.breached.mockResolvedValue(true);
    expect((await password(req(credentials))).status).toBe(422);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
  });
  it("rate-limits before verifying passwords", async () => {
    mocks.limit.mockReturnValue({ ok: false, retryAfterSec: 60 });
    const response = await password(req(credentials));
    expect(response.status).toBe(429); expect(response.headers.get("retry-after")).toBe("60");
    expect(mocks.verify).not.toHaveBeenCalled();
  });
  it("rejects concurrent password replacement without revoking sessions", async () => {
    mocks.db.user.updateMany.mockResolvedValue({ count: 0 });
    expect((await password(req(credentials))).status).toBe(409);
    expect(mocks.db.authSession.deleteMany).not.toHaveBeenCalled();
    expect(mocks.clear).not.toHaveBeenCalled();
  });
});
describe("session and device ownership", () => {
  it("cannot sign out another user's session", async () => {
    mocks.db.authSession.deleteMany.mockResolvedValue({ count: 0 });
    expect((await security(req({ action: "signOutSession", id: "foreign" }))).status).toBe(404);
    expect(mocks.db.authSession.deleteMany).toHaveBeenCalledWith({ where: { id: "foreign", userId: "user-1" } });
    expect(mocks.clear).not.toHaveBeenCalled();
  });
  it("signing out the current session clears its cookie", async () => {
    const response = await security(req({ action: "signOutSession", id: "current" }));
    expect(await response.json()).toEqual({ ok: true, signedOut: true });
    expect(mocks.clear).toHaveBeenCalledOnce();
  });
  it("signs out other sessions while keeping the current session and trust", async () => {
    expect((await security(req({ action: "signOutOthers" }))).status).toBe(200);
    expect(mocks.db.authSession.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1", id: { not: "current" } } });
    expect(mocks.db.device.updateMany).not.toHaveBeenCalled();
    expect(mocks.clear).not.toHaveBeenCalled();
  });
  it("forgets an owned device and its sessions, including the current session if associated", async () => {
    const response = await security(req({ action: "forgetDevice", id: "device-1" }));
    expect(await response.json()).toEqual({ ok: true, signedOut: true });
    expect(mocks.db.device.updateMany).toHaveBeenCalledWith({ where: { id: "device-1", userId: "user-1" }, data: { trusted: false } });
    expect(mocks.db.authSession.deleteMany).toHaveBeenCalledWith({ where: { userId: "user-1", deviceId: "device-1" } });
  });
  it("does not sign out the current session when forgetting a different device", async () => {
    mocks.db.authSession.findFirst.mockResolvedValue(null);
    const response = await security(req({ action: "forgetDevice", id: "device-2" }));
    expect(await response.json()).toEqual({ ok: true, signedOut: false });
    expect(mocks.clear).not.toHaveBeenCalled();
  });
  it("cannot forget a device belonging to another user", async () => {
    mocks.db.device.updateMany.mockResolvedValue({ count: 0 });
    expect((await security(req({ action: "forgetDevice", id: "foreign" }))).status).toBe(404);
    expect(mocks.db.authSession.deleteMany).not.toHaveBeenCalled();
  });
  it("requires an owned current session", async () => {
    mocks.current.mockResolvedValue({ id: "current", userId: "other" });
    expect((await security(req({ action: "signOutOthers" }))).status).toBe(404);
    expect(mocks.db.authSession.deleteMany).not.toHaveBeenCalled();
  });
  it.each([
    [preferences, defaultSettings], [password, credentials], [security, { action: "signOutOthers" }], [profile, {}],
  ] as const)("honors access denial", async (handler, body) => {
    mocks.access.mockResolvedValue(Response.json({ error: "Forbidden" }, { status: 403 }));
    expect((await handler(req(body))).status).toBe(403);
    expect(mocks.db.$transaction).not.toHaveBeenCalled();
    expect(mocks.db.userSettings.upsert).not.toHaveBeenCalled();
  });
});
