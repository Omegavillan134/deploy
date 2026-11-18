import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import crypto from "crypto";
const mocks = vi.hoisted(() => ({ values: new Map<string, string>(), get: vi.fn(), set: vi.fn(), consume: vi.fn(), cleanup: vi.fn(), release: vi.fn() }));
vi.mock("next/headers", () => ({ cookies: async () => ({ get: mocks.get, set: mocks.set }) }));
vi.mock("@/lib/rate-limit-store", () => ({ consumeRateLimitBuckets: mocks.consume, releaseRateLimitReservations: mocks.release, removeExpiredRateLimitBuckets: mocks.cleanup }));
const load = () => import("@/lib/rate-limit");
const req = (ip = "203.0.113.7") => new Request("https://lms.example.test/api/auth/login", { headers: { "x-forwarded-for": ip } });
beforeEach(() => {
  vi.resetModules(); vi.resetAllMocks(); vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("NEXTAUTH_SECRET", "test-secret-with-at-least-thirty-two-characters");
  mocks.values.clear(); mocks.get.mockImplementation((name: string) => mocks.values.has(name) ? { value: mocks.values.get(name) } : undefined);
  mocks.set.mockImplementation((name: string, value: string) => mocks.values.set(name, value));
  mocks.consume.mockResolvedValue({ ok: true, retryAfterSec: 0 }); mocks.cleanup.mockResolvedValue(undefined);
  vi.spyOn(crypto, "randomInt").mockReturnValue(1 as never);
});
afterEach(() => { vi.restoreAllMocks(); vi.unstubAllEnvs(); });
describe("shared device and account rate limits", () => {
  it("releases a successful attempt once while keeping request-volume protection", async () => {
    const resetAt = "2026-11-18T10:00:00.000Z";
    mocks.consume.mockImplementation(async (buckets: { keyHash: string }[]) => ({ ok: true, retryAfterSec: 0, reservations: buckets.map(b => ({ keyHash: b.keyHash, resetAt })) }));
    const { rateLimit } = await load();
    const result = await rateLimit("login", 3, 300000, { req: req() }, true);
    const buckets = mocks.consume.mock.calls[0][0];
    expect(buckets.map((b: { limit: number }) => b.limit)).toEqual([3, 60, 30, 600]);
    await result.release?.(); await result.release?.();
    expect(mocks.release).toHaveBeenCalledOnce();
    expect(mocks.release).toHaveBeenCalledWith(buckets.slice(0, 2).map((b: { keyHash: string }) => ({ keyHash: b.keyHash, resetAt })));
  });
  it("releases only this successful request's reservations and only once", async () => {
    let reservations: { keyHash: string; resetAt: string }[] = [];
    mocks.consume.mockImplementation(async (buckets: { keyHash: string }[]) => { reservations = buckets.map(b => ({ keyHash: b.keyHash, resetAt: "2026-11-18T10:00:00.000Z" })); return { ok: true, retryAfterSec: 0, reservations }; });
    const { rateLimit } = await load();
    const result = await rateLimit("login", 3, 300000, { req: req() }, true);
    expect(mocks.consume).toHaveBeenCalledWith(expect.any(Array), 300000, true);
    expect(mocks.release).not.toHaveBeenCalled();
    await result.release?.(); await result.release?.();
    expect(mocks.release).toHaveBeenCalledExactlyOnceWith(reservations.slice(0, 2));
  });
  it("does not provide a release for a failed or unavailable reservation", async () => {
    mocks.consume.mockResolvedValue({ ok: false, retryAfterSec: 60 });
    const { rateLimit } = await load();
    const result = await rateLimit("login", 3, 300000, { req: req() }, true);
    expect(result.ok).toBe(false); expect(result.release).toBeUndefined();
    expect(mocks.release).not.toHaveBeenCalled();
  });
  it("sets a persistent secure HttpOnly device cookie independent of the network", async () => {
    const { rateLimit, RATE_DEVICE_COOKIE } = await load();
    await rateLimit("login", 3, 300000, { req: req(), account: "one@cvsu.edu.ph" });
    expect(RATE_DEVICE_COOKIE).toBe("__Host-cvsu_rate_device");
    expect(mocks.set).toHaveBeenCalledWith(RATE_DEVICE_COOKIE, expect.stringMatching(/^[A-Za-z0-9_-]{43}$/), { httpOnly: true, secure: true, sameSite: "strict", path: "/", maxAge: 15552000 });
  });
  it("keeps the same device and account keys after switching Wi-Fi", async () => {
    const { rateLimit } = await load();
    await rateLimit("login", 3, 300000, { req: req(), account: "ONE@cvsu.edu.ph " });
    await rateLimit("login", 3, 300000, { req: req("198.51.100.8"), account: "one@cvsu.edu.ph" });
    const first = mocks.consume.mock.calls[0][0], next = mocks.consume.mock.calls[1][0];
    expect(first[0]).toEqual(next[0]); expect(first[2]).toEqual(next[2]); expect(first[1]).not.toEqual(next[1]); expect(mocks.set).toHaveBeenCalledOnce();
  });
  it("keeps account limits when cookies are cleared or another browser is used", async () => {
    const { rateLimit } = await load(); await rateLimit("login", 3, 300000, { req: req(), account: "one@cvsu.edu.ph" });
    mocks.values.clear(); await rateLimit("login", 3, 300000, { req: req("198.51.100.8"), account: "one@cvsu.edu.ph" });
    const first = mocks.consume.mock.calls[0][0], next = mocks.consume.mock.calls[1][0];
    expect(first[0]).not.toEqual(next[0]); expect(first[2]).toEqual(next[2]);
  });
  it("preserves device limits when a different account is entered", async () => {
    const { rateLimit } = await load(); await rateLimit("login", 3, 300000, { req: req(), account: "one@cvsu.edu.ph" });
    await rateLimit("login", 3, 300000, { req: req(), account: "two@cvsu.edu.ph" });
    expect(mocks.consume.mock.calls[0][0][0]).toEqual(mocks.consume.mock.calls[1][0][0]); expect(mocks.consume.mock.calls[0][0][2]).not.toEqual(mocks.consume.mock.calls[1][0][2]);
  });
  it("uses shared storage again in a fresh server module, with no local counter reset", async () => {
    const first = await load(); await first.rateLimit("login", 3, 300000, { req: req(), account: "one@cvsu.edu.ph" });
    const buckets = mocks.consume.mock.calls[0][0]; vi.resetModules(); const second = await load();
    mocks.consume.mockResolvedValue({ ok: false, retryAfterSec: 120 });
    expect(await second.rateLimit("login", 3, 300000, { req: req(), account: "one@cvsu.edu.ph" })).toEqual({ ok: false, retryAfterSec: 120 });
    expect(mocks.consume.mock.calls[1][0]).toEqual(buckets);
  });
  it("stores only keyed hashes and keeps the account and device at three attempts", async () => {
    const { rateLimit } = await load(); await rateLimit("login", 3, 300000, { req: req(), account: "one@cvsu.edu.ph" });
    expect(mocks.consume.mock.calls[0][0].map((b: { limit: number }) => b.limit)).toEqual([3, 60, 3]);
    for (const bucket of mocks.consume.mock.calls[0][0]) expect(bucket.keyHash).toMatch(/^[a-f0-9]{64}$/);
    expect(JSON.stringify(mocks.consume.mock.calls)).not.toContain("one@cvsu.edu.ph"); expect(JSON.stringify(mocks.consume.mock.calls)).not.toContain("203.0.113.7");
  });
  it("replaces malformed cookie values", async () => {
    const { rateLimit, RATE_DEVICE_COOKIE } = await load(); mocks.values.set(RATE_DEVICE_COOKIE, "forged-short-id");
    await rateLimit("login", 3, 300000, { req: req() }); expect(mocks.set).toHaveBeenCalledOnce(); expect(mocks.consume.mock.calls[0][0]).toHaveLength(2);
  });
  it("blocks safely when storage fails, instead of using a fresh local counter", async () => {
    const { rateLimit } = await load(); mocks.consume.mockRejectedValue(new Error("private database details"));
    expect(await rateLimit("login", 3, 300000, { req: req() })).toEqual({ ok: false, retryAfterSec: 30, unavailable: true });
  });
  it("blocks safely if the production signing secret is missing", async () => {
    const { rateLimit } = await load(); vi.stubEnv("NEXTAUTH_SECRET", "");
    expect(await rateLimit("login", 3, 300000, { req: req() })).toMatchObject({ ok: false, unavailable: true }); expect(mocks.consume).not.toHaveBeenCalled();
  });
  it("cleans expired rows opportunistically without failing a valid request", async () => {
    const { rateLimit } = await load(); vi.mocked(crypto.randomInt).mockReturnValue(0 as never); mocks.cleanup.mockRejectedValue(new Error("cleanup failed"));
    expect((await rateLimit("login", 3, 300000, { req: req() })).ok).toBe(true); expect(mocks.cleanup).toHaveBeenCalledOnce();
  });
  it("rejects invalid configuration before touching storage", async () => {
    const { rateLimit } = await load(); await expect(rateLimit("login", 0, 300000)).rejects.toThrow("Invalid rate limit configuration"); expect(mocks.consume).not.toHaveBeenCalled();
  });
  it("reads the forwarded address with fallbacks", async () => {
    const { clientIp } = await load(); expect(clientIp(req())).toBe("203.0.113.7");
    expect(clientIp(new Request("https://lms.example.test", { headers: { "x-real-ip": "203.0.113.8" } }))).toBe("203.0.113.8"); expect(clientIp(new Request("https://lms.example.test"))).toBe("127.0.0.1");
  });
});
