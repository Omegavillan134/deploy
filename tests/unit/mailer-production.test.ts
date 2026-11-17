import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sendMail } from "@/lib/mailer";
const relay = vi.fn();
beforeEach(() => {
  vi.stubEnv("NODE_ENV", "production"); vi.stubEnv("MAIL_WEBHOOK_URL", "https://mail.example.test/send");
  vi.stubGlobal("fetch", relay); relay.mockReset();
  vi.spyOn(console, "log").mockImplementation(() => {}); vi.spyOn(console, "error").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
describe("production email privacy", () => {
  it("does not log email contents when configuration is missing", async () => {
    vi.stubEnv("MAIL_WEBHOOK_URL", "");
    await expect(sendMail("student@example.test", "Verification", "private-code")).rejects.toThrow("temporarily unavailable");
    expect(console.log).not.toHaveBeenCalled(); expect(relay).not.toHaveBeenCalled();
  });
  it("does not log response bodies, recipients, URLs or codes after relay failure", async () => {
    relay.mockResolvedValue(Response.json({ ok: false, secret: "private-response" }, { status: 500 }));
    await expect(sendMail("student@example.test", "Verification", "private-code")).rejects.toThrow("temporarily unavailable");
    expect(console.log).not.toHaveBeenCalled(); expect(console.error).toHaveBeenCalledWith("[mail] Email relay delivery failed.");
    expect(JSON.stringify(vi.mocked(console.error).mock.calls)).not.toMatch(/private|student|https/);
  });
  it("requires HTTPS for production delivery", async () => {
    vi.stubEnv("MAIL_WEBHOOK_URL", "http://mail.example.test/send");
    await expect(sendMail("student@example.test", "Verification", "private-code")).rejects.toThrow(); expect(relay).not.toHaveBeenCalled();
  });
  it("uses the next relay when delivery fails, with a bounded request signal", async () => {
    vi.stubEnv("MAIL_WEBHOOK_URL", "https://one.example.test,https://two.example.test");
    relay.mockRejectedValueOnce(new Error("private-response")).mockResolvedValueOnce(Response.json({ ok: true }));
    await sendMail("student@example.test", "Verification", "private-code");
    expect(relay).toHaveBeenCalledTimes(2); expect(relay.mock.calls[1][1].signal).toBeInstanceOf(AbortSignal); expect(console.log).not.toHaveBeenCalled();
  });
  it("preserves local development mail preview", async () => {
    vi.stubEnv("NODE_ENV", "development"); vi.stubEnv("MAIL_WEBHOOK_URL", "");
    await sendMail("student@example.test", "Verification", "sample-local-code"); expect(console.log).toHaveBeenCalledOnce();
  });
});
