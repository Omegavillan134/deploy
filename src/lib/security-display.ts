const reasons: Record<string, string> = {
  FAILED_LOGIN: "The email or password was incorrect.",
  ACCOUNT_LOCKED: "Too many failed sign-in attempts temporarily locked the account.",
  OTP_LOCKED: "Too many incorrect verification codes temporarily locked verification.",
  UNAUTH_PROBE: "Access to a protected resource was denied.",
  RATE_LIMITED: "Too many requests were made in a short period.",
  DOC_PARSE_FAILED: "The uploaded document could not be processed.",
  PASSWORD_RESET_REQUESTED: "A password reset was requested.",
  PASSWORD_RESET_SUCCESS: "The password was successfully reset.",
};

export function securityDisplay(type: string, detail: string | null) {
  let device = "Not recorded";
  let context = detail;
  try {
    const parsed = JSON.parse(detail ?? "null");
    if (parsed?.securityContext === 1) {
      device = typeof parsed.device === "string" && parsed.device ? parsed.device : device;
      context = typeof parsed.detail === "string" ? parsed.detail : null;
    }
  } catch {   }
  return { device, reason: reasons[type] ?? "Reason not recorded.", detail: context };
}
