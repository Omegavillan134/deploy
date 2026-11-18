import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ user: vi.fn(), otp: vi.fn(), claim: vi.fn(), failed: vi.fn(), establish: vi.fn(), enroll: vi.fn(), audit: vi.fn(), changePassword: vi.fn(), revoke: vi.fn(), forget: vi.fn(), transaction: vi.fn(), release: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { user: { findUnique: mocks.user }, otpCode: { findFirst: mocks.otp, updateMany: mocks.claim, update: mocks.failed }, $transaction: mocks.transaction } }));
vi.mock("@/lib/auth/common", () => ({ hashOtp: () => "hash", establishSession: mocks.establish, enrollMethod: mocks.enroll }));
vi.mock("@/lib/auth/session", () => ({ publicUser: (user: { id: string }) => ({ id: user.id }) }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit: () => ({ ok: true, release: mocks.release }), clientIp: () => "192.0.2.33" }));
vi.mock("@/lib/audit", () => ({ audit: mocks.audit, securityEvent: vi.fn() }));
vi.mock("@/lib/password", () => ({ hashPassword: () => "new-hash" }));
vi.mock("@/lib/breach", () => ({ isBreachedPassword: async () => false }));
import { POST as verify } from "@/app/api/auth/otp/verify/route";
import { POST as reset } from "@/app/api/auth/reset/route";
const now = new Date("2026-11-16T00:00:00+08:00");
const request = (password?: string) => new Request("http://localhost/api/auth/test", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ email: "one@cvsu.edu.ph", code: "123456", ...(password ? { password } : {}) }) });
beforeEach(() => {
  vi.resetAllMocks(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(now);
  mocks.user.mockResolvedValue({ id: "one", role: "STUDENT", approved: true, passwordHash: "old-hash" });
  mocks.otp.mockResolvedValue({ id: "code-1", codeHash: "hash", expiresAt: new Date(now.getTime() + 600000), attempts: 0 });
  mocks.claim.mockResolvedValue({ count: 1 });
  mocks.transaction.mockImplementation(async callback => callback({ otpCode: { updateMany: mocks.claim }, user: { update: mocks.changePassword }, authSession: { deleteMany: mocks.revoke }, device: { updateMany: mocks.forget } }));
});
afterEach(() => { vi.useRealTimers(); });
describe("successful verification consumes and expires codes exactly once", () => {
  it("expires a login code immediately and rejects a second claim without another session", async () => {
    mocks.claim.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    expect((await verify(request())).status).toBe(200);
    expect(mocks.release).toHaveBeenCalledTimes(2);
    expect((await verify(request())).status).toBe(401);
    expect(mocks.claim).toHaveBeenCalledWith({ where: { id: "code-1", userId: "one", purpose: "LOGIN", codeHash: "hash", consumedAt: null, expiresAt: { gt: now }, attempts: { lt: 3 } }, data: { consumedAt: now, expiresAt: now } });
    expect(mocks.establish).toHaveBeenCalledOnce(); expect(mocks.audit).toHaveBeenCalledOnce();
  });
  it("does not establish a session when a code expires at the current instant", async () => {
    mocks.otp.mockResolvedValue({ id: "code-1", codeHash: "hash", expiresAt: now, attempts: 0 });
    expect((await verify(request())).status).toBe(401); expect(mocks.establish).not.toHaveBeenCalled(); expect(mocks.release).not.toHaveBeenCalled();
  });
  it("consumes a reset code once and revokes sessions and remembered trust atomically", async () => {
    mocks.claim.mockResolvedValueOnce({ count: 1 }).mockResolvedValueOnce({ count: 0 });
    expect((await reset(request("ValidPassword1"))).status).toBe(200);
    expect((await reset(request("ValidPassword1"))).status).toBe(401);
    expect(mocks.changePassword).toHaveBeenCalledOnce();
    expect(mocks.revoke).toHaveBeenCalledWith({ where: { userId: "one" } });
    expect(mocks.forget).toHaveBeenCalledWith({ where: { userId: "one" }, data: { trusted: false } });
    expect(mocks.claim.mock.calls[0][0].data).toEqual({ consumedAt: now, expiresAt: now });
  });
});
