import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "crypto";

const mocks = vi.hoisted(() => ({
  values: new Map<string, string>(), headers: new Headers(),
  get: vi.fn(), set: vi.fn(),
  find: vi.fn(), create: vi.fn(), remove: vi.fn(), removeMany: vi.fn(), update: vi.fn(), user: vi.fn(), device: vi.fn(),
}));
vi.mock("next/headers", () => ({ headers: () => mocks.headers, cookies: () => ({ get: mocks.get, set: mocks.set }) }));
vi.mock("@/lib/db", () => ({ db: {
  authSession: { findUnique: mocks.find, create: mocks.create, delete: mocks.remove, deleteMany: mocks.removeMany, update: mocks.update },
  user: { findFirst: mocks.user }, device: { upsert: mocks.device },
} }));

const load = async () => ({ ...await import("@/lib/auth/session-binding"), ...await import("@/lib/auth/session") });
const user = { id: "user-1", role: "STUDENT" };
beforeEach(() => {
  vi.resetModules(); vi.resetAllMocks(); vi.stubEnv("NODE_ENV", "production");
  mocks.values.clear();
  mocks.headers = new Headers({ host: "lms.example.test", "user-agent": "Browser 1", "accept-language": "en-PH", "x-forwarded-for": "192.0.2.1" });
  mocks.get.mockImplementation((name: string) => mocks.values.has(name) ? { value: mocks.values.get(name) } : undefined);
  mocks.set.mockImplementation((name: string, value: string, options: { maxAge: number }) => options.maxAge === 0 ? mocks.values.delete(name) : mocks.values.set(name, value));
  mocks.remove.mockResolvedValue({}); mocks.removeMany.mockResolvedValue({ count: 1 });
  mocks.update.mockResolvedValue({}); mocks.create.mockResolvedValue({}); mocks.device.mockResolvedValue({ id: "device-1" });
});
afterEach(() => { vi.unstubAllEnvs(); });

async function signedIn() {
  const auth = await load();
  const binding = auth.newSessionBinding();
  mocks.values.set(auth.SESSION_COOKIE, "sample-session-token");
  mocks.values.set(auth.SESSION_BINDING_COOKIE, binding);
  mocks.find.mockResolvedValue({ id: "session-1", userId: user.id, user, fpHash: auth.hashSessionBinding(binding), expiresAt: new Date(Date.now() + 6 * 86_400_000) });
  return auth;
}

describe("production session persistence", () => {
  it("keeps a valid session across navigation and network/browser changes", async () => {
    const auth = await signedIn();
    expect(await auth.getSessionUser()).toEqual(user);
    mocks.headers = new Headers({ host: "lms.example.test", "user-agent": "Browser 2", "accept-language": "fil-PH", "x-forwarded-for": "198.51.100.2" });
    expect(await auth.getSessionUser()).toEqual(user);
    expect(mocks.remove).not.toHaveBeenCalled();
  });
  it("sets persistent, host-only, secure HttpOnly cookies for both secrets", async () => {
    const auth = await load();
    await auth.setSessionCookie("session-token", auth.newSessionBinding());
    expect(mocks.set.mock.calls.map(call => call[0])).toEqual(["__Host-cvsu_browser", "__Host-cvsu_session"]);
    for (const call of mocks.set.mock.calls) {
      expect(call[2]).toEqual({ httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 604800 });
      expect(call[2]).not.toHaveProperty("domain");
    }
  });
  it("rejects a copied session token without its browser binding", async () => {
    const auth = await signedIn();
    mocks.values.delete(auth.SESSION_BINDING_COOKIE);
    expect(await auth.getSessionUser()).toBeNull();
    expect(mocks.remove).toHaveBeenCalledWith({ where: { id: "session-1" } });
  });
  it("rejects an incorrect or malformed browser binding", async () => {
    const auth = await signedIn();
    mocks.values.set(auth.SESSION_BINDING_COOKIE, auth.newSessionBinding());
    expect(await auth.getSessionUser()).toBeNull();
    expect(auth.matchesSessionBinding(auth.hashSessionBinding(auth.newSessionBinding()), "bad-value")).toBe(false);
  });
  it("still rejects expired or revoked sessions", async () => {
    const auth = await signedIn();
    mocks.find.mockResolvedValueOnce({ id: "expired", user, expiresAt: new Date(Date.now() - 1000) }).mockResolvedValueOnce(null);
    expect(await auth.getSessionUser()).toBeNull();
    expect(await auth.getSessionUser()).toBeNull();
  });
  it("does not query account data without a session token", async () => {
    const auth = await load();
    expect(await auth.getSessionUser()).toBeNull();
    expect(mocks.find).not.toHaveBeenCalled();
  });
  it("preserves valid legacy sessions without weakening their existing checks", async () => {
    const auth = await signedIn();
    mocks.find.mockResolvedValue({ id: "legacy-1", user, fpHash: createHash("sha256").update("Browser 1|en-PH|192.0.2.1").digest("hex"), expiresAt: new Date(Date.now() + 6 * 86_400_000) });
    expect(await auth.getSessionUser()).toEqual(user);
    mocks.headers.set("x-forwarded-for", "198.51.100.2");
    expect(await auth.getSessionUser()).toBeNull();
    expect(mocks.remove).toHaveBeenCalledWith({ where: { id: "legacy-1" } });
  });
  it("clears session cookies but preserves the rate-limit device on logout", async () => {
    const auth = await signedIn();
    mocks.values.set("__Host-cvsu_rate_device", "persistent-security-device");
    await auth.destroySession();
    expect(mocks.values.get("__Host-cvsu_rate_device")).toBe("persistent-security-device");
    expect(mocks.removeMany).toHaveBeenCalledOnce();
    expect(mocks.values.has(auth.SESSION_COOKIE)).toBe(false);
    expect(mocks.values.has(auth.SESSION_BINDING_COOKIE)).toBe(false);
    for (const call of mocks.set.mock.calls) expect(call[2]).toMatchObject({ maxAge: 0, secure: true, path: "/", expires: new Date(0) });
  });
  it("stores only a hash of the binding when establishing a new session", async () => {
    const auth = await load();
    const { establishSession } = await import("@/lib/auth/common");
    await establishSession(new Request("https://lms.example.test/api/auth/otp/verify", { headers: mocks.headers }), user.id, false);
    const binding = mocks.values.get(auth.SESSION_BINDING_COOKIE)!;
    expect(auth.isSessionBinding(binding)).toBe(true);
    expect(mocks.create.mock.calls[0][0].data).toMatchObject({ userId: user.id, fpHash: auth.hashSessionBinding(binding), ip: "192.0.2.1" });
    expect(mocks.create.mock.calls[0][0].data.fpHash).not.toContain(binding);
  });
  it("reuses the same browser binding on subsequent sign-ins", async () => {
    const auth = await signedIn();
    const binding = mocks.values.get(auth.SESSION_BINDING_COOKIE);
    const { establishSession } = await import("@/lib/auth/common");
    await establishSession(new Request("https://lms.example.test/api/auth/otp/verify", { headers: mocks.headers }), user.id, false);
    expect(mocks.values.get(auth.SESSION_BINDING_COOKIE)).toBe(binding);
  });
  it("rejects obsolete preview flags, role cookies and headers without a session", async () => {
    vi.stubEnv("LOCAL_UI_PREVIEW", "true");
    mocks.values.set("cvsu_preview_role", "ADMIN");
    mocks.headers.set("x-lms-preview-role", "ADMIN");
    const auth = await load();
    expect(await auth.getSessionUser()).toBeNull();
    expect(mocks.find).not.toHaveBeenCalled();
    expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.set).not.toHaveBeenCalled();
  });
});
