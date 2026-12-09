import { describe, expect, it } from "vitest";
import { calendarDateFromKey, isRecurringHoliday, schoolDateKey } from "@/lib/calendar-date";

describe("calendar school date", () => {
  it.each([
    ["2026-11-12T15:59:59Z", "2026-11-12"],
    ["2026-11-12T16:00:00Z", "2026-11-13"],
    ["2026-12-31T16:00:00Z", "2027-01-01"],
    ["2028-02-28T16:00:00Z", "2028-02-29"],
  ])("uses the Philippine date at %s", (instant, expected) => {
    expect(schoolDateKey(new Date(instant))).toBe(expected);
  });

  it("preserves month-end dates rather than clamping to the 28th", () => {
    const day = calendarDateFromKey("2026-01-31");
    expect([day.getFullYear(), day.getMonth(), day.getDate()]).toEqual([2026, 0, 31]);
  });
});

describe("recurring holidays", () => {
  it("matches the same month and day in any year", () => {
    expect(isRecurringHoliday(calendarDateFromKey("2027-01-01"), 1, 1)).toBe(true);
    expect(isRecurringHoliday(calendarDateFromKey("2030-12-25"), 12, 25)).toBe(true);
    expect(isRecurringHoliday(calendarDateFromKey("2027-01-02"), 1, 1)).toBe(false);
  });
});
