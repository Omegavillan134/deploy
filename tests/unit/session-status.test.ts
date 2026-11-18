import { afterEach, describe, expect, it, vi } from "vitest";
import { sessionHasExpired } from "@/lib/session-status";

afterEach(() => vi.unstubAllGlobals());

describe("expired dashboard sessions", () => {
  it("identifies an expired or missing session without using cached account data", async () => {
    const fetcher = vi.fn().mockResolvedValue(new Response(null, { status: 401 }));
    vi.stubGlobal("fetch", fetcher);
    expect(await sessionHasExpired()).toBe(true);
    expect(fetcher).toHaveBeenCalledWith("/api/auth/me", expect.objectContaining({ credentials: "same-origin", cache: "no-store" }));
  });
  it.each([200, 403, 404, 429, 500, 503])("does not log users out for HTTP %s", async status => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response(null, { status })));
    expect(await sessionHasExpired()).toBe(false);
  });
  it("does not log users out when offline or a request is aborted", async () => {
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("Network unavailable")));
    expect(await sessionHasExpired()).toBe(false);
  });
});
