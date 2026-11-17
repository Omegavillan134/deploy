import { describe, expect, it } from "vitest";
import { timeParts, timeValue, wrapWheelIndex } from "@/lib/time-picker";

describe("event time picker", () => {
  it.each([
    ["00:00", "12", "00", "AM"],
    ["12:00", "12", "00", "PM"],
    ["13:21", "01", "21", "PM"],
    ["23:59", "11", "59", "PM"],
    ["08:05", "08", "05", "AM"],
  ])("preserves %s through 12-hour selection", (value, hour, minute, period) => {
    expect(timeParts(value)).toEqual({ hour, minute, period });
    expect(timeValue(hour, minute, period)).toBe(value);
  });
  it("starts an optional time at 8 AM without setting the form value", () => {
    expect(timeParts("")).toEqual({ hour: "08", minute: "00", period: "AM" });
  });
  it("wraps a descending minute wheel down from 00 to 59 and back up", () => {
    const minutes = Array.from({ length: 60 }, (_, index) => String(59 - index).padStart(2, "0"));
    expect(minutes[wrapWheelIndex(minutes.indexOf("00") + 1, 60)]).toBe("59");
    expect(minutes[wrapWheelIndex(minutes.indexOf("59") - 1, 60)]).toBe("00");
  });
  it("wraps hours in both directions", () => {
    expect(wrapWheelIndex(12, 12)).toBe(0);
    expect(wrapWheelIndex(-1, 12)).toBe(11);
  });
});

import { availableTimeOptions, constrainTime, timeMinutes } from "@/lib/time-picker";
import { minimumSchoolTime } from "@/lib/calendar-date";

describe("future Philippine time selection", () => {
  it.each([
    ["2026-11-16T00:00:00Z", "2026-11-16", 481],
    ["2026-11-16T00:15:45Z", "2026-11-16", 496],
    ["2026-11-16T04:00:00Z", "2026-11-16", 721],
    ["2026-11-16T15:59:00Z", "2026-11-16", 1440],
    ["2026-11-16T00:00:00Z", "2026-11-17", 0],
    ["2026-11-16T00:00:00Z", "2026-11-15", 1440],
    ["2026-11-15T16:00:00Z", "2026-11-16", 1],
  ])("limits %s on %s to minute %s", (instant, date, expected) => {
    expect(minimumSchoolTime(date, new Date(instant))).toBe(expected);
  });

  it("normalizes a past selection and offers only future wheel combinations", () => {
    for (const minimum of [1, 481, 496, 720, 721, 1439]) {
      for (const value of ["00:00", "08:00", "12:00", "23:59"]) {
        const parts = constrainTime(timeParts(value), minimum);
        expect(timeMinutes(parts)).toBeGreaterThanOrEqual(minimum);
        const options = availableTimeOptions(parts, minimum);
        expect(options.hours).toContain(parts.hour);
        expect(options.minutes).toContain(parts.minute);
        for (const hour of options.hours) {
          const selection = constrainTime({ ...parts, hour }, minimum);
          const next = availableTimeOptions(selection, minimum);
          for (const minute of next.minutes) {
            expect(timeMinutes({ ...selection, minute })).toBeGreaterThanOrEqual(minimum);
          }
        }
      }
    }
  });

  it("keeps all hours and minutes available on future dates", () => {
    for (const period of ["AM", "PM"]) {
      const options = availableTimeOptions({ hour: "12", minute: "00", period }, 0);
      expect(options.hours).toHaveLength(12);
      expect(options.minutes).toHaveLength(60);
    }
  });
});
