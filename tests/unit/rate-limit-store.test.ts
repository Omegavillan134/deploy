import { beforeEach, describe, expect, it, vi } from "vitest";
const mocks = vi.hoisted(() => ({ query: vi.fn(), execute: vi.fn() }));
vi.mock("@/lib/db", () => ({ db: { $queryRaw: mocks.query, $executeRaw: mocks.execute } }));
import { consumeRateLimitBuckets, releaseRateLimitReservations, removeExpiredRateLimitBuckets } from "@/lib/rate-limit-store";
beforeEach(() => { vi.resetAllMocks(); });
describe("shared counter storage", () => {
  it("returns window-bound reservations and rejects incomplete receipts", async () => {
    const reservations = [{ keyHash: "hash", resetAt: "2026-11-18T10:00:00.000Z" }];
    mocks.query.mockResolvedValue([{ ok: true, retryAfterSec: 0, reservations }]);
    expect((await consumeRateLimitBuckets([{ keyHash: "hash", limit: 3 }], 300000, true)).reservations).toEqual(reservations);
    mocks.query.mockResolvedValue([{ ok: true, retryAfterSec: 0 }]);
    await expect(consumeRateLimitBuckets([{ keyHash: "hash", limit: 3 }], 300000, true)).rejects.toThrow();
  });
  it("releases matching windows under row locks without resetting unrelated failures", async () => {
    await releaseRateLimitReservations([{ keyHash: "hash", resetAt: "2026-11-18T10:00:00.000Z" }]);
    const query = mocks.execute.mock.calls[0][0];
    expect(query.text).toContain('b."resetAt" = r."resetAt"');
    expect(query.text).toContain("FOR UPDATE OF b");
    expect(query.text).toContain('b."count" - 1');
    expect(query.values).toContain("hash");
  });
  it("uses one parameterized atomic upsert for all requested counters", async () => {
    mocks.query.mockResolvedValue([{ ok: true, retryAfterSec: 0 }]);
    expect(await consumeRateLimitBuckets([{ keyHash: "account-hash", limit: 3 }, { keyHash: "device-hash", limit: 3 }], 300000)).toEqual({ ok: true, retryAfterSec: 0 });
    expect(mocks.query).toHaveBeenCalledOnce(); const query = mocks.query.mock.calls[0][0];
    expect(query.text).toContain('ON CONFLICT ("keyHash") DO UPDATE'); expect(query.text).toContain("statement_timestamp()"); expect(query.text).not.toContain("account-hash"); expect(query.values).toContain("account-hash");
  });
  it("returns the database's remaining wait without recomputing it on the server clock", async () => {
    mocks.query.mockResolvedValue([{ ok: false, retryAfterSec: 59 }]); expect(await consumeRateLimitBuckets([{ keyHash: "hash", limit: 3 }], 60000)).toEqual({ ok: false, retryAfterSec: 59 });
  });
  it("rejects missing or malformed database results", async () => {
    mocks.query.mockResolvedValue([]); await expect(consumeRateLimitBuckets([{ keyHash: "hash", limit: 3 }], 60000)).rejects.toThrow();
  });
  it("deletes only expired buckets in bounded batches", async () => {
    await removeExpiredRateLimitBuckets(); const query = mocks.execute.mock.calls[0][0].join(""); expect(query).toContain('"resetAt" <= statement_timestamp()'); expect(query).toContain("LIMIT 100 FOR UPDATE SKIP LOCKED");
  });
});
