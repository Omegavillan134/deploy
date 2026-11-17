import { describe, expect, it, vi } from "vitest";
import { runInNewContext } from "vm";
import { isThemePreference, themeBootstrap, THEME_STORAGE_KEY } from "@/lib/theme";

function initialize(saved: string | null, dark: boolean, unavailable = false) {
  const root = { dataset: {} as Record<string, string> };
  const getItem = vi.fn(() => { if (unavailable) throw new Error("Storage unavailable"); return saved; });
  runInNewContext(themeBootstrap, {
    document: { documentElement: root }, localStorage: { getItem },
    window: { matchMedia: () => ({ matches: dark }) },
  });
  expect(getItem).toHaveBeenCalledWith(THEME_STORAGE_KEY);
  return root.dataset;
}
describe("theme before the first page paint", () => {
  it.each([true, false])("defaults to the device appearance (dark=%s)", dark => {
    expect(initialize(null, dark)).toEqual({ lmsThemePreference: "system", lmsTheme: dark ? "dark" : "light" });
  });
  it.each([true, false])("keeps an explicit choice even when the device differs (dark=%s)", dark => {
    expect(initialize("light", dark).lmsTheme).toBe("light");
    expect(initialize("dark", dark).lmsTheme).toBe("dark");
  });
  it("restores the system option using the current device theme", () => {
    expect(initialize("system", true).lmsTheme).toBe("dark");
    expect(initialize("system", false).lmsTheme).toBe("light");
  });
  it("ignores invalid stored values", () => {
    expect(initialize("unexpected-value", true)).toEqual({ lmsThemePreference: "system", lmsTheme: "dark" });
    expect(isThemePreference("unexpected-value")).toBe(false);
  });
  it("still follows the device when browser storage is blocked", () => {
    expect(initialize(null, true, true).lmsTheme).toBe("dark");
  });
});
