import crypto from "crypto";

export const SESSION_BINDING_PREFIX = "browser:v1:";
export const SESSION_BINDING_COOKIE = process.env.NODE_ENV === "production" ? "__Host-cvsu_browser" : "cvsu_browser";

export function isSessionBinding(value?: string): value is string {
  return typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);
}

export function newSessionBinding() {
  return crypto.randomBytes(32).toString("base64url");
}

export function hashSessionBinding(value: string) {
  return SESSION_BINDING_PREFIX + crypto.createHash("sha256").update(value).digest("hex");
}

export function matchesSessionBinding(stored: string, value?: string) {
  if (!isSessionBinding(value)) return false;
  const expected = Buffer.from(hashSessionBinding(value));
  const actual = Buffer.from(stored);
  return actual.length === expected.length && crypto.timingSafeEqual(actual, expected);
}
