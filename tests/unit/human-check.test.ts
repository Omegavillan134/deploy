import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { verifyHuman } from "@/lib/human-check";
const relay = vi.fn(); const req = new Request("https://lms.example.test/api/auth/login");
beforeEach(() => { vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("NEXTAUTH_URL", "https://lms.example.test"); vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "public-test-site-key"); vi.stubEnv("TURNSTILE_SECRET_KEY", "private-test-secret"); vi.stubGlobal("fetch", relay); relay.mockReset(); });
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); });
describe("server-validated human checks", () => {
  it("requires both keys in production and never uses the development bypass", async () => {
    vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", ""); vi.stubEnv("TURNSTILE_SECRET_KEY", ""); expect((await verifyHuman(req, "token", "login"))?.status).toBe(503); expect(relay).not.toHaveBeenCalled();
  });
  it("allows keyless local development only", async () => {
    vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", ""); vi.stubEnv("TURNSTILE_SECRET_KEY", ""); expect(await verifyHuman(req, undefined, "login")).toBeNull();
  });
  it("rejects missing and oversized tokens without calling the provider", async () => {
    expect((await verifyHuman(req, undefined, "login"))?.status).toBe(403); expect((await verifyHuman(req, "x".repeat(2049), "login"))?.status).toBe(403); expect(relay).not.toHaveBeenCalled();
  });
  it("verifies with the server secret and accepts only the expected hostname and action", async () => {
    relay.mockResolvedValue(Response.json({ success: true, hostname: "lms.example.test", action: "login" })); expect(await verifyHuman(req, "one-time-token", "login")).toBeNull();
    expect(relay.mock.calls[0][0]).toBe("https://challenges.cloudflare.com/turnstile/v0/siteverify"); expect(relay.mock.calls[0][1].body.get("secret")).toBe("private-test-secret"); expect(relay.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
  });
  it.each([
    { success: false, "error-codes": ["timeout-or-duplicate"] }, { success: true, hostname: "attacker.example.test", action: "login" }, { success: true, hostname: "lms.example.test", action: "register" },
  ])("rejects expired, replayed, foreign-host and wrong-action tokens", async data => {
    relay.mockResolvedValue(Response.json(data)); expect((await verifyHuman(req, "invalid-token", "login"))?.status).toBe(403);
  });
  it("fails closed with a safe message when the provider cannot be reached", async () => {
    relay.mockRejectedValue(new Error("private-response-secret")); const response = await verifyHuman(req, "one-time-token", "login"); expect(response?.status).toBe(503); expect(await response?.text()).not.toContain("private");
  });
  it("requires an explicit trusted production application URL", async () => {
    vi.stubEnv("NEXTAUTH_URL", ""); expect((await verifyHuman(req, "one-time-token", "login"))?.status).toBe(503); expect(relay).not.toHaveBeenCalled();
  });
});


it("rejects Cloudflare's public test credentials in production", async () => {
  vi.stubEnv("NEXT_PUBLIC_TURNSTILE_SITE_KEY", "1x" + "0".repeat(20) + "AA");
  expect((await verifyHuman(req, "token", "login"))?.status).toBe(503); expect(relay).not.toHaveBeenCalled();
});
