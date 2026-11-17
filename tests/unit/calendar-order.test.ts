import { describe, expect, it } from "vitest";
import { clockMinutes, schoolTimeMinutes, sortCalendarItems } from "@/lib/calendar-order";

describe("calendar items in time order", () => {
  it("puts a 1 AM deadline before an 8 AM consultation regardless of input order", () => {
    const items = [{ id: "consultation", timeLabel: "8:00 AM – 9:00 AM" }, { id: "deadline", timeLabel: "1:00 AM" }, { id: "afternoon", timeLabel: "2:00 PM" }];
    expect(sortCalendarItems(items).map(item => item.id)).toEqual(["deadline", "consultation", "afternoon"]);
    expect(items[0].id).toBe("consultation");
  });
  it("handles midnight, noon, 24-hour meetings, and late-night deadlines", () => {
    expect(sortCalendarItems([{ timeLabel: "11:59 PM" }, { timeLabel: "12:00 PM" }, { timeLabel: "08:30–10:00" }, { timeLabel: "12:00 AM" }]).map(item => item.timeLabel)).toEqual(["12:00 AM", "08:30–10:00", "12:00 PM", "11:59 PM"]);
    expect(clockMinutes("1 AM")).toBe(60);
    expect(clockMinutes("8:00 a.m.")).toBe(480);
    expect(clockMinutes("25:00")).toBeNull();
    expect(clockMinutes("09:99")).toBeNull();
  });
  it("uses exact school-time metadata, keeps equal times stable, and puts untimed items last", () => {
    expect(sortCalendarItems([{ id: "unknown" }, { id: "first", startMinutes: 480, timeLabel: "wrong label" }, { id: "second", startMinutes: 480 }, { id: "early", startMinutes: 60 }]).map(item => item.id)).toEqual(["early", "first", "second", "unknown"]);
  });
  it("keeps all-day holidays before timed events", () => {
    expect(sortCalendarItems([{ id: "event", startMinutes: 60 }, { id: "holiday", kind: "HOLIDAY" }]).map(item => item.id)).toEqual(["holiday", "event"]);
  });
  it("calculates times in the Philippines independently of the server timezone", () => {
    expect(schoolTimeMinutes(new Date("2026-11-12T17:00:00Z"))).toBe(60);
    expect(schoolTimeMinutes(new Date("2026-11-13T00:00:00Z"))).toBe(480);
  });
});
