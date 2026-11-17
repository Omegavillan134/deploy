import { describe, expect, it } from "vitest";
import { beginVerification, clearVerification, readVerificationDeadline, verificationRemaining } from "@/lib/verification-state";
import { activeVerification, verificationCooldown } from "@/lib/auth/verification";

function storage() {
  const entries = new Map<string, string>();
  return { entries, getItem: (key: string) => entries.get(key) ?? null, setItem: (key: string, value: string) => { entries.set(key, value); }, removeItem: (key: string) => { entries.delete(key); } };
}
const now = new Date("2026-11-16T00:00:00+08:00").getTime();
describe("account-specific verification countdown", () => {
  it("starts a fresh code at 600 seconds", () => {
    const until = beginVerification("LOGIN", "one@cvsu.edu.ph", undefined, storage(), now);
    expect(verificationRemaining(until, now)).toBe(600);
  });
  it("keeps 559 seconds when returning after 41 seconds, rather than restarting", () => {
    const tab = storage(); beginVerification("LOGIN", "one@cvsu.edu.ph", undefined, tab, now);
    const until = beginVerification("LOGIN", "one@cvsu.edu.ph", undefined, tab, now + 41000);
    expect(verificationRemaining(until, now + 41000)).toBe(559);
    expect(verificationRemaining(until, now + 46000)).toBe(554);
  });
  it("does not reuse another account's countdown", () => {
    const tab = storage(); beginVerification("LOGIN", "one@cvsu.edu.ph", undefined, tab, now);
    expect(readVerificationDeadline("LOGIN", "two@cvsu.edu.ph", tab, now)).toBe(0);
    const second = beginVerification("LOGIN", "two@cvsu.edu.ph", undefined, tab, now + 41000);
    expect(verificationRemaining(second, now + 41000)).toBe(600);
    expect(verificationRemaining(readVerificationDeadline("LOGIN", "one@cvsu.edu.ph", tab, now + 41000), now + 41000)).toBe(559);
  });
  it("normalizes email case but keeps login, registration and reset attempts separate", () => {
    const tab = storage(); beginVerification("LOGIN", "One@CVSU.EDU.PH", undefined, tab, now);
    expect(readVerificationDeadline("LOGIN", "one@cvsu.edu.ph", tab, now)).toBe(now + 600000);
    expect(readVerificationDeadline("REGISTER", "one@cvsu.edu.ph", tab, now)).toBe(0);
    expect(readVerificationDeadline("RESET_PASSWORD", "one@cvsu.edu.ph", tab, now)).toBe(0);
  });
  it("uses the original server expiry even when only 300 seconds remain", () => {
    const until = beginVerification("REGISTER", "one@cvsu.edu.ph", new Date(now + 300000).toISOString(), storage(), now);
    expect(verificationRemaining(until, now)).toBe(300);
  });
  it("does not extend an already-expired server code", () => {
    expect(verificationRemaining(beginVerification("LOGIN", "one@cvsu.edu.ph", new Date(now - 1).toISOString(), storage(), now), now)).toBe(0);
  });
  it("clears only the completed account and stores only timestamps", () => {
    const tab = storage(); beginVerification("LOGIN", "one@cvsu.edu.ph", undefined, tab, now); beginVerification("LOGIN", "two@cvsu.edu.ph", undefined, tab, now);
    expect([...tab.entries.values()].every(value => /^\d+$/.test(value))).toBe(true);
    clearVerification("LOGIN", "one@cvsu.edu.ph", tab);
    expect(readVerificationDeadline("LOGIN", "one@cvsu.edu.ph", tab, now)).toBe(0);
    expect(readVerificationDeadline("LOGIN", "two@cvsu.edu.ph", tab, now)).toBe(now + 600000);
  });
  it("does not reset exhausted attempts or accept consumed and expired codes", () => {
    const pending = { expiresAt: new Date(now + 600000), attempts: 2, consumedAt: null };
    expect(activeVerification(pending, now)).toBe(true);
    expect(verificationCooldown(pending, now)).toBe(600);
    expect(activeVerification({ ...pending, attempts: 3 }, now)).toBe(false);
    expect(activeVerification({ ...pending, consumedAt: new Date(now) }, now)).toBe(false);
    expect(activeVerification(pending, now + 600000)).toBe(false);
  });
});
