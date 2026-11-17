import { describe, expect, it } from "vitest";
import { isSubmissionClosed } from "@/lib/submission-deadline";

describe("exact deadline cutoff", () => {
  const due = "2026-11-15T01:00:00+08:00";
  const instant = new Date(due).getTime();
  it("allows work immediately before the Philippine due time", () => expect(isSubmissionClosed(due, instant - 1)).toBe(false));
  it("closes at the due time and afterwards", () => {
    expect(isSubmissionClosed(due, instant)).toBe(true);
    expect(isSubmissionClosed(due, instant + 1)).toBe(true);
  });
  it("compares the same instant in UTC and Philippine time", () => expect(isSubmissionClosed("2026-11-14T17:00:00Z", instant)).toBe(true));
  it("leaves an assignment without a deadline open", () => expect(isSubmissionClosed(null, instant)).toBe(false));
});
