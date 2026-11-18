import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const hooks = vi.hoisted(() => ({ effects: [] as (() => (() => void) | void)[] }));
vi.mock("react", () => ({ useEffect: (effect: () => (() => void) | void) => hooks.effects.push(effect) }));
vi.mock("next/navigation", () => ({ usePathname: () => "/dashboard" }));
import SessionGuard from "@/components/dashboard/SessionGuard";

let cleanup: (() => void) | void;
let browser: EventTarget & { location: { replace: ReturnType<typeof vi.fn> } };
let page: EventTarget & { hidden: boolean };
const fetcher = vi.fn();
const mount = () => { SessionGuard(); cleanup = hooks.effects[0](); };

beforeEach(() => {
  vi.useFakeTimers(); hooks.effects.length = 0; fetcher.mockReset();
  fetcher.mockResolvedValue(new Response(null, { status: 200 }));
  browser = Object.assign(new EventTarget(), { location: { replace: vi.fn() }, setTimeout, clearTimeout, setInterval, clearInterval });
  page = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal("window", browser); vi.stubGlobal("document", page);
  vi.stubGlobal("navigator", { onLine: true }); vi.stubGlobal("fetch", fetcher);
});
afterEach(() => { cleanup?.(); cleanup = undefined; vi.useRealTimers(); vi.unstubAllGlobals(); });

describe("dashboard session monitoring", () => {
  it("returns an expired session to login without requiring manual navigation", async () => {
    fetcher.mockResolvedValue(new Response(null, { status: 401 }));
    mount(); await vi.advanceTimersByTimeAsync(0);
    expect(browser.location.replace).toHaveBeenCalledWith("/login?reason=session-expired");
  });
  it("rechecks when returning to a tab and when the periodic timer runs", async () => {
    mount(); await vi.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledTimes(1);
    browser.dispatchEvent(new Event("focus")); await vi.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledTimes(2);
    fetcher.mockResolvedValue(new Response(null, { status: 401 }));
    await vi.advanceTimersByTimeAsync(60000);
    expect(browser.location.replace).toHaveBeenCalledOnce();
  });
  it("waits for connectivity instead of logging out an offline user", async () => {
    vi.stubGlobal("navigator", { onLine: false }); mount();
    await vi.advanceTimersByTimeAsync(60000); expect(fetcher).not.toHaveBeenCalled();
    vi.stubGlobal("navigator", { onLine: true });
    browser.dispatchEvent(new Event("online")); await vi.advanceTimersByTimeAsync(0);
    expect(fetcher).toHaveBeenCalledOnce(); expect(browser.location.replace).not.toHaveBeenCalled();
  });
  it("does not redirect after unmount while an old response is finishing", async () => {
    let resolve!: (value: Response) => void;
    fetcher.mockReturnValue(new Promise<Response>(done => { resolve = done; }));
    mount(); cleanup?.(); cleanup = undefined;
    resolve(new Response(null, { status: 401 })); await vi.advanceTimersByTimeAsync(0);
    expect(browser.location.replace).not.toHaveBeenCalled();
    browser.dispatchEvent(new Event("focus")); expect(fetcher).toHaveBeenCalledOnce();
  });
});
