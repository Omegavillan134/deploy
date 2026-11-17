import { describe, expect, it } from "vitest";
import { placeholderCount, readLoadingLayout, rememberLoadingLayout, type LoadingCounts } from "@/lib/loading-layout";

describe("adaptive loading layouts", () => {
  it("reuses a class count already loaded by Overview without another request", () => {
    const cache = new Map<string, LoadingCounts>();
    rememberLoadingLayout(cache, "/dashboard", { classes: 3, totalClasses: 8 });
    expect(readLoadingLayout(cache, "/dashboard/classes")).toEqual({ classes: 8 });
    rememberLoadingLayout(cache, "/dashboard/classes", { classes: 2 });
    expect(readLoadingLayout(cache, "/dashboard/classes")).toEqual({ classes: 2 });
    expect(readLoadingLayout(cache, "/dashboard/classes/unknown")).toEqual({});
  });
  it("uses a modest first-visit default and preserves known empty lists", () => {
    expect(placeholderCount(undefined, 12)).toBe(3);
    expect(placeholderCount(0, 12)).toBe(0);
    expect(placeholderCount(1, 12)).toBe(1);
    expect(placeholderCount(2, 12)).toBe(2);
  });
  it("limits large lists to visible capacity and adapts when the screen grows", () => {
    expect(placeholderCount(1000, 2)).toBe(2);
    expect(placeholderCount(1000, 12)).toBe(12);
    expect(placeholderCount(2, 12)).toBe(2);
    expect(placeholderCount(5, -20)).toBe(1);
  });
  it("keeps page and class counts separate and refreshes them after data changes", () => {
    const cache = new Map<string, LoadingCounts>();
    rememberLoadingLayout(cache, "/dashboard/classes", { classes: 2 });
    rememberLoadingLayout(cache, "/dashboard", { classes: 2, primary: 0 });
    rememberLoadingLayout(cache, "/dashboard/classes/first", { assignments: 1 });
    rememberLoadingLayout(cache, "/dashboard/classes/second", { assignments: 40 });
    rememberLoadingLayout(cache, "/dashboard/classes", { classes: 0 });
    expect(cache.get("/dashboard/classes")).toEqual({ classes: 0 });
    expect(cache.get("/dashboard")).toEqual({ classes: 2, primary: 0 });
    expect(cache.get("/dashboard/classes/first")).toEqual({ assignments: 1 });
    expect(cache.get("/dashboard/classes/second")).toEqual({ assignments: 40 });
  });
  it("does not share counts across account-scoped caches or retain unbounded history", () => {
    const first = new Map<string, LoadingCounts>();
    const second = new Map<string, LoadingCounts>();
    for (let index = 0; index < 70; index++) rememberLoadingLayout(first, `/classes/${index}`, { rows: index });
    expect(first.size).toBe(64);
    expect(first.has("/classes/0")).toBe(false);
    expect(second.size).toBe(0);
  });
  it("ignores invalid counts and stores a copy of the loaded numbers", () => {
    const cache = new Map<string, LoadingCounts>();
    const counts = { classes: 2, negative: -1, invalid: NaN, infinite: Infinity };
    rememberLoadingLayout(cache, "/dashboard/classes", counts);
    counts.classes = 50;
    expect(cache.get("/dashboard/classes")).toEqual({ classes: 2 });
    expect(placeholderCount(NaN, 5)).toBe(3);
  });
});
