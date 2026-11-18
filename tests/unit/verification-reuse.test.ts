import { TERMS_VERSION, PRIVACY_VERSION } from "@/lib/legal";
vi.mock("@/lib/human-check", () => ({ verifyHuman: async () => null }));
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn(), device: vi.fn(), otp: vi.fn(), create: vi.fn(), consume: vi.fn(), pending: vi.fn(), updatePending: vi.fn(), upsertPending: vi.fn(), expirePending: vi.fn(), password: vi.fn(), mail: vi.fn(), enroll: vi.fn(), release: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: mocks.user }, device: { findUnique: mocks.device }, otpCode: { findFirst: mocks.otp, create: mocks.create, updateMany: mocks.consume }, pendingRegistration: { findUnique: mocks.pending, update: mocks.updatePending, upsert: mocks.upsertPending, updateMany: mocks.expirePending } } }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => ({ ok: true, release: mocks.release }), clientIp: () => "192.0.2.12" }));
vi.mock("@/lib/auth/common", () => ({ enrollMethod: mocks.enroll, establishSession: vi.fn(), generateOtp: () => "123456", hashOtp: () => "sample-hash" }));
vi.mock("@/lib/password", () => ({ verifyPassword: mocks.password, hashPassword: () => "hashed-password" }));
vi.mock("@/lib/mailer", () => ({ sendMail: mocks.mail, signinOtpEmail: () => "Code email", verifyOtpEmail: () => "Verification email" }));
vi.mock("@/lib/audit", () => ({ securityEvent: vi.fn() }));
vi.mock("@/lib/device", () => ({ deviceFingerprint: () => "sample-device" }));
vi.mock("@/lib/auth/session", () => ({ publicUser: vi.fn() }));
vi.mock("@/lib/breach", () => ({ isBreachedPassword: async () => false }));
import { POST as login } from "@/app/api/auth/login/route";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as forgot } from "@/app/api/auth/forgot/route";
import { POST as legacyRequest } from "@/app/api/auth/otp/request/route";
const now = new Date("2026-11-16T00:00:00+08:00");
const request = (body: object) => new Request("http://localhost/api/auth/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ acceptTerms: true, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, ...body }) });
const account = { id: "one", email: "one@cvsu.edu.ph", role: "STUDENT", approved: true, passwordHash: "hashed-password" };
const pending = () => ({ id: "code-1", userId: "one", email: account.email, passwordHash: "hashed-password", firstName: "First", lastName: "Last", studentNumber: "2026-00001", role: "STUDENT", attempts: 2, consumedAt: null, createdAt: new Date(now.getTime() - 300000), expiresAt: new Date(now.getTime() + 300000) });
beforeEach(() => {
  vi.resetAllMocks(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(now); vi.stubEnv("ALLOW_DEVCODES", "false");
  mocks.user.mockResolvedValue(account); mocks.password.mockResolvedValue(true); mocks.device.mockResolvedValue(null);
  mocks.otp.mockResolvedValue(null); mocks.pending.mockResolvedValue(null); mocks.create.mockResolvedValue({}); mocks.consume.mockResolvedValue({ count: 0 }); mocks.upsertPending.mockResolvedValue({});
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllEnvs(); });
describe("reuse an unexpired code for the same account", () => {
  it("does not charge correct password checks when switching accounts", async () => {
    mocks.otp.mockResolvedValue(pending());
    for (let i=0;i<5;i++) {
      mocks.user.mockResolvedValue({ ...account, id: "user-"+i, email: "user-"+i+"@cvsu.edu.ph" });
      expect((await login(request({ email: "user-"+i+"@cvsu.edu.ph", password: "ValidPassword1" }))).status).toBe(200);
    }
    expect(mocks.release).toHaveBeenCalledTimes(10);
  });
  it("keeps incorrect password attempts charged", async () => {
    mocks.password.mockResolvedValue(false);
    expect((await login(request({ email: account.email, password: "IncorrectPassword1" }))).status).toBe(401);
    expect(mocks.release).not.toHaveBeenCalled();
  });
  it("reports a safe service error if a successful attempt cannot be released", async () => {
    mocks.release.mockRejectedValue(new Error("private storage error"));
    const response = await login(request({ email: account.email, password: "ValidPassword1" }));
    expect(response.status).toBe(503); expect(await response.text()).not.toContain("private storage");
    expect(mocks.mail).not.toHaveBeenCalled();
  });
  it.each([
    { acceptTerms: false },
    { acceptTerms: undefined },
    { acceptTerms: "true" },
    { termsVersion: "old-version" },
    { privacyVersion: "old-version" },
  ])("rejects registration without current policy acceptance: %j", async overrides => {
    const response = await register(request({ firstName: "First", lastName: "Last", studentNumber: "2026-00001", email: account.email, password: "ValidPassword1", role: "STUDENT", ...overrides }));
    expect(response.status).toBe(400);
    expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.upsertPending).not.toHaveBeenCalled();
    expect(mocks.mail).not.toHaveBeenCalled();
  });
  it("does not issue login codes through the legacy route without a password", async () => {
    expect((await legacyRequest(request({ email: account.email }))).status).toBe(400);
    expect(mocks.mail).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled(); expect(mocks.user).not.toHaveBeenCalled();
  });
  it("returns the current login attempt without sending mail, consuming it, or changing its expiry", async () => {
    mocks.otp.mockResolvedValue(pending());
    const response = await login(request({ email: account.email, password: "ValidPassword1" }));
    expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ reused: true, resendAfterSec: 300, expiresAt: pending().expiresAt.toISOString() });
    expect(mocks.mail).not.toHaveBeenCalled(); expect(mocks.consume).not.toHaveBeenCalled(); expect(mocks.create).not.toHaveBeenCalled();
    expect(mocks.otp).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "one", purpose: "LOGIN", consumedAt: null } }));
  });
  it("blocks an explicit resend until all 600 seconds have elapsed", async () => {
    mocks.otp.mockResolvedValue({ ...pending(), expiresAt: new Date(now.getTime() + 559000) });
    const response = await login(request({ email: account.email, password: "ValidPassword1", resend: true }));
    expect(response.status).toBe(429); expect(await response.json()).toMatchObject({ retryAfterSec: 559 }); expect(mocks.mail).not.toHaveBeenCalled();
  });
  it("creates a new login code with exactly 600 seconds after expiry", async () => {
    mocks.otp.mockResolvedValue({ ...pending(), expiresAt: new Date(now.getTime() - 1) });
    const response = await login(request({ email: account.email, password: "ValidPassword1", resend: true }));
    expect(await response.json()).toMatchObject({ resendAfterSec: 600, expiresAt: new Date(now.getTime() + 600000).toISOString() });
    expect(mocks.mail).toHaveBeenCalledOnce();
  });
  it("does not reuse or consume another account's login code", async () => {
    mocks.user.mockResolvedValue({ ...account, id: "two", email: "two@cvsu.edu.ph" });
    mocks.otp.mockImplementation(async ({ where }) => where.userId === "one" ? pending() : null);
    expect((await login(request({ email: "two@cvsu.edu.ph", password: "ValidPassword1" }))).status).toBe(200);
    expect(mocks.consume).toHaveBeenCalledWith({ where: { userId: "two", purpose: "LOGIN", consumedAt: null }, data: { consumedAt: now } });
  });
  it("retains an exhausted login code until expiry instead of resetting its attempts", async () => {
    mocks.otp.mockResolvedValue({ ...pending(), attempts: 3 });
    expect((await login(request({ email: account.email, password: "ValidPassword1" }))).status).toBe(429);
    expect(mocks.create).not.toHaveBeenCalled();
  });
  it("reuses registration verification while retaining its code, expiry and failed attempts", async () => {
    mocks.user.mockResolvedValue(null); mocks.pending.mockResolvedValue(pending());
    const response = await register(request({ firstName: "First", lastName: "Last", studentNumber: "2026-00001", email: account.email, password: "ValidPassword1", role: "STUDENT" }));
    expect(await response.json()).toMatchObject({ reused: true, resendAfterSec: 300 });
    expect(mocks.updatePending).toHaveBeenCalledWith({ where: { email: account.email }, data: { firstName: "First", lastName: "Last", studentNumber: "2026-00001", role: "STUDENT" } });
    expect(mocks.upsertPending).not.toHaveBeenCalled(); expect(mocks.mail).not.toHaveBeenCalled();
  });
  it("does not overwrite another person's pending registration credentials", async () => {
    mocks.user.mockResolvedValue(null); mocks.pending.mockResolvedValue(pending()); mocks.password.mockResolvedValue(false);
    expect((await register(request({ firstName: "Other", lastName: "Person", studentNumber: "2026-00002", email: account.email, password: "DifferentPassword1" }))).status).toBe(200);
    expect(mocks.updatePending).not.toHaveBeenCalled(); expect(mocks.upsertPending).not.toHaveBeenCalled(); expect(mocks.mail).not.toHaveBeenCalled();
  });
  it("does not replace a valid reset code or expose its expiry in the recovery response", async () => {
    mocks.otp.mockResolvedValue(pending());
    const response = await forgot(request({ email: account.email }));
    expect(response.status).toBe(200); expect(await response.json()).not.toHaveProperty("expiresAt");
    expect(mocks.mail).not.toHaveBeenCalled(); expect(mocks.consume).not.toHaveBeenCalled();
    expect(mocks.otp).toHaveBeenCalledWith(expect.objectContaining({ where: { userId: "one", purpose: "RESET_PASSWORD", consumedAt: null } }));
  });
});


describe("production verification delivery", () => {
  it("never returns login codes when the development flag is enabled in production", async () => {
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("ALLOW_DEVCODES", "true");
    const response = await login(request({ email: account.email, password: "ValidPassword1" }));
    expect(response.status).toBe(200); expect(await response.json()).not.toHaveProperty("devCode");
  });
  it("never returns registration codes in production", async () => {
    vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("ALLOW_DEVCODES", "true"); mocks.user.mockResolvedValue(null);
    const response = await register(request({ firstName: "First", lastName: "Last", studentNumber: "2026-00001", email: account.email, password: "ValidPassword1" }));
    expect(response.status).toBe(200); expect(await response.json()).not.toHaveProperty("devCode");
  });
  it("expires an undelivered login code and returns a safe retry error", async () => {
    mocks.mail.mockRejectedValue(new Error("private webhook details"));
    const response = await login(request({ email: account.email, password: "ValidPassword1" }));
    expect(response.status).toBe(503); expect(await response.text()).not.toContain("private webhook");
    expect(mocks.consume).toHaveBeenLastCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: account.id, purpose: "LOGIN", codeHash: "sample-hash" }), data: { consumedAt: now, expiresAt: now } }));
  });
  it("allows registration to retry after delivery failure", async () => {
    mocks.user.mockResolvedValue(null); mocks.mail.mockRejectedValue(new Error("private relay failure"));
    const response = await register(request({ firstName: "First", lastName: "Last", studentNumber: "2026-00001", email: account.email, password: "ValidPassword1" }));
    expect(response.status).toBe(503); expect(mocks.expirePending).toHaveBeenCalledWith({ where: { email: account.email, codeHash: "sample-hash" }, data: { expiresAt: now } });
  });
  it("keeps account recovery generic after delivery failure and expires the undelivered code", async () => {
    mocks.mail.mockRejectedValue(new Error("private relay failure"));
    const response = await forgot(request({ email: account.email }));
    expect(response.status).toBe(200); expect(await response.json()).toMatchObject({ ok: true });
    expect(mocks.consume).toHaveBeenLastCalledWith(expect.objectContaining({ where: expect.objectContaining({ userId: account.id, purpose: "RESET_PASSWORD", codeHash: "sample-hash" }), data: { consumedAt: now, expiresAt: now } }));
  });
});
