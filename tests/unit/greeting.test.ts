import { describe, expect, it } from "vitest";
import { timeGreeting, welcomeLine } from "@/lib/greeting";

describe("Philippine time greetings", () => {
  it.each([
    ["2026-11-11T16:00:00Z", "Good morning"],
    ["2026-11-12T03:59:59Z", "Good morning"],
    ["2026-11-12T04:00:00Z", "Good afternoon"],
    ["2026-11-12T09:59:59Z", "Good afternoon"],
    ["2026-11-12T10:00:00Z", "Good evening"],
    ["2026-11-12T15:59:59Z", "Good evening"],
  ])("formats %s in Asia/Manila", (instant, expected) => {
    expect(timeGreeting(new Date(instant))).toBe(expected);
  });

  it("addresses the user naturally", () => {
    expect(welcomeLine("Red", "Alambag", new Date("2026-11-12T04:00:00Z")))
      .toBe("Good afternoon, Red Alambag!");
  });

  it("handles an empty name without a dangling comma", () => {
    expect(welcomeLine("", "", new Date("2026-11-12T04:00:00Z")))
      .toBe("Good afternoon!");
  });
});
