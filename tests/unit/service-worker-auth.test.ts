import { beforeEach, describe, expect, it, vi } from "vitest";
import { readFileSync } from "fs";
import { runInNewContext } from "vm";

type Event = { request?: { method: string; url: string; mode?: string }; respondWith: (response: Promise<Response>) => void; waitUntil: (promise: Promise<unknown>) => void };
const source = readFileSync(new URL("../../public/sw.js", import.meta.url), "utf8");
const handlers = new Map<string, (event: Event) => void>();
const mocks = { fetch: vi.fn(), open: vi.fn(), match: vi.fn(), put: vi.fn(), keys: vi.fn(), remove: vi.fn(), claim: vi.fn(), skip: vi.fn() };
beforeEach(() => {
  vi.resetAllMocks(); handlers.clear();
  mocks.open.mockResolvedValue({ match: mocks.match, put: mocks.put });
  mocks.match.mockResolvedValue(null); mocks.put.mockResolvedValue(undefined);
  mocks.keys.mockResolvedValue(["cvsu-lms-v2", "cvsu-lms-static-v3", "unrelated-cache"]);
  mocks.remove.mockResolvedValue(true); mocks.claim.mockResolvedValue(undefined);
  runInNewContext(source, {
    self: { location: { origin: "https://lms.example.test" }, addEventListener: (name: string, handler: (event: Event) => void) => handlers.set(name, handler), skipWaiting: mocks.skip, clients: { claim: mocks.claim } },
    caches: { open: mocks.open, keys: mocks.keys, delete: mocks.remove }, fetch: mocks.fetch, URL, Response, Promise,
  });
});

async function request(path: string, mode?: string) {
  let response: Promise<Response> | undefined;
  handlers.get("fetch")!({ request: { method: "GET", url: `https://lms.example.test${path}`, mode }, respondWith: value => { response = value; }, waitUntil: () => {} });
  return response!;
}

describe("production cache and authentication", () => {
  it.each(["localhost", "127.0.0.1", "[::1]"])("leaves local development assets uncached on %s", host => {
    const origin = `http://${host}:3000`;
    runInNewContext(source, { self: { location: { origin }, addEventListener: (name: string, handler: (event: Event) => void) => handlers.set(name, handler) }, URL });
    const respondWith = vi.fn();
    handlers.get("fetch")!({ request: { method: "GET", url: `${origin}/_next/static/chunks/app.js` }, respondWith, waitUntil: vi.fn() });
    expect(respondWith).not.toHaveBeenCalled();
    expect(mocks.open).not.toHaveBeenCalled();
  });
  it("does not precache dashboard or sign-in pages", async () => {
    let installed: Promise<unknown> | undefined;
    handlers.get("install")!({ respondWith: () => {}, waitUntil: promise => { installed = promise; } });
    await installed;
    expect(mocks.fetch).not.toHaveBeenCalled();
    expect(mocks.put).not.toHaveBeenCalled();
  });
  it.each(["/dashboard", "/login", "/api/auth/me", "/dashboard?_rsc=sample"])("never caches account responses at %s", async path => {
    mocks.fetch.mockResolvedValue(new Response("Private account response"));
    expect(await (await request(path)).text()).toBe("Private account response");
    expect(mocks.open).not.toHaveBeenCalled();
    expect(mocks.put).not.toHaveBeenCalled();
  });
  it("shows an offline message rather than cached login or account content", async () => {
    mocks.fetch.mockRejectedValue(new Error("Offline"));
    mocks.match.mockResolvedValue(new Response("Old sign-in page"));
    const response = await request("/dashboard", "navigate");
    expect(response.status).toBe(503);
    expect(await response.text()).toContain("Reconnect to the internet");
    expect(mocks.match).not.toHaveBeenCalled();
  });
  it("returns a network error for offline APIs instead of an HTML login page", async () => {
    mocks.fetch.mockRejectedValue(new Error("Offline"));
    expect((await request("/api/auth/me")).type).toBe("error");
  });
  it("still caches public static assets", async () => {
    mocks.fetch.mockResolvedValue(new Response("Public asset"));
    expect(await (await request("/_next/static/chunks/app.js")).text()).toBe("Public asset");
    expect(mocks.put).toHaveBeenCalledOnce();
  });
  it("clears old LMS caches while preserving unrelated caches", async () => {
    let activated: Promise<unknown> | undefined;
    handlers.get("activate")!({ respondWith: () => {}, waitUntil: promise => { activated = promise; } });
    await activated;
    expect(mocks.remove).toHaveBeenCalledWith("cvsu-lms-v2");
    expect(mocks.remove).toHaveBeenCalledWith("cvsu-lms-static-v3");
    expect(mocks.remove).toHaveBeenCalledTimes(2);
  });
});
