import { TERMS_VERSION, PRIVACY_VERSION } from "@/lib/legal";
import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ limit: vi.fn(), human: vi.fn(), user: vi.fn(), code: vi.fn(), pending: vi.fn() }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: mocks.limit, clientIp: () => "203.0.113.5" }));
vi.mock("@/lib/human-check", () => ({ verifyHuman: mocks.human }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: mocks.user }, otpCode: { findFirst: mocks.code }, pendingRegistration: { findUnique: mocks.pending } } }));
vi.mock("@/lib/audit", () => ({ securityEvent: vi.fn(), audit: vi.fn() }));
vi.mock("@/lib/breach", () => ({ isBreachedPassword: async () => false }));
import { POST as login } from "@/app/api/auth/login/route";
import { POST as requestCode } from "@/app/api/auth/otp/request/route";
import { POST as verify } from "@/app/api/auth/otp/verify/route";
import { POST as register } from "@/app/api/auth/register/route";
import { POST as registrationVerify } from "@/app/api/auth/register/verify/route";
import { POST as forgot } from "@/app/api/auth/forgot/route";
import { POST as reset } from "@/app/api/auth/reset/route";
const body = { acceptTerms: true, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, firstName: "Sample", lastName: "Student", studentNumber: "2026-00001", email: "one@cvsu.edu.ph", password: "ValidPassword12", code: "123456", humanToken: "sample-token" };
const request = () => new Request("https://lms.example.test/api/auth/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
const handlers = [login, requestCode, verify, register, registrationVerify, forgot, reset];
beforeEach(() => { vi.resetAllMocks(); mocks.limit.mockResolvedValue({ ok: true, retryAfterSec: 0 }); mocks.human.mockResolvedValue(Response.json({ error: "Complete the security check." }, { status: 403 })); });
describe("authentication protection", () => {
  it.each(handlers)("does not inspect credentials or accounts without a verified human check", async handler => {
    expect((await handler(request())).status).toBe(403); expect(mocks.user).not.toHaveBeenCalled(); expect(mocks.code).not.toHaveBeenCalled(); expect(mocks.pending).not.toHaveBeenCalled(); expect(mocks.limit).toHaveBeenCalledOnce();
    expect(mocks.limit.mock.calls[0].slice(0, 4)).toEqual([expect.any(String), 3, expect.any(Number), expect.objectContaining({ req: expect.any(Request) })]);
  });
  it.each(handlers)("blocks the next request with a Retry-After header when the shared limit is reached", async handler => {
    mocks.limit.mockResolvedValue({ ok: false, retryAfterSec: 60 }); const response = await handler(request()); expect(response.status).toBe(429); expect(response.headers.get("Retry-After")).toBe("60"); expect(mocks.human).not.toHaveBeenCalled(); expect(mocks.user).not.toHaveBeenCalled();
  });
  it.each(handlers)("fails closed if shared storage is unavailable", async handler => {
    mocks.limit.mockResolvedValue({ ok: false, retryAfterSec: 30, unavailable: true }); const response = await handler(request()); expect(response.status).toBe(503); expect(await response.text()).not.toMatch(/DATABASE|prisma|secret|stack/); expect(mocks.user).not.toHaveBeenCalled();
  });
});


describe("account protection after the human check", () => {
  it.each(handlers)("keeps the account blocked even if a different device passes its preliminary limit", async handler => {
    mocks.human.mockResolvedValue(null); mocks.limit.mockResolvedValueOnce({ ok: true, retryAfterSec: 0 }).mockResolvedValueOnce({ ok: false, retryAfterSec: 90 });
    const response = await handler(request()); expect(response.status).toBe(429); expect(response.headers.get("Retry-After")).toBe("90"); expect(mocks.user).not.toHaveBeenCalled();
    expect(mocks.limit.mock.calls[1][0]).toContain(body.email); expect(mocks.limit.mock.calls[1][1]).toBe(3);
  });
  it.each(handlers)("fails closed if only the shared account check fails", async handler => {
    mocks.human.mockResolvedValue(null); mocks.limit.mockResolvedValueOnce({ ok: true, retryAfterSec: 0 }).mockResolvedValueOnce({ ok: false, retryAfterSec: 30, unavailable: true });
    expect((await handler(request())).status).toBe(503); expect(mocks.user).not.toHaveBeenCalled();
  });
});
