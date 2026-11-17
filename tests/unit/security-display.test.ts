import { describe, expect, it } from "vitest";
import { securityDisplay } from "@/lib/security-display";

describe("security event display", () => {
  it("preserves legacy details without inventing a device", () => {
    expect(securityDisplay("FAILED_LOGIN", "person@example.test")).toEqual({
      device: "Not recorded", reason: "The email or password was incorrect.", detail: "person@example.test",
    });
  });
  it("reads captured device information and original context", () => {
    expect(securityDisplay("ACCOUNT_LOCKED", JSON.stringify({
      securityContext: 1, device: "Chrome on Windows", detail: "Locked for 300 seconds",
    }))).toMatchObject({ device: "Chrome on Windows", detail: "Locked for 300 seconds" });
  });
  it("handles missing device and unknown event reasons", () => {
    expect(securityDisplay("NEW_EVENT", null)).toEqual({
      device: "Not recorded", reason: "Reason not recorded.", detail: null,
    });
    expect(securityDisplay("NEW_EVENT", '{"securityContext":1,"device":null}').device).toBe("Not recorded");
  });
});
