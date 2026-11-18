import crypto from "crypto";
import { cookies } from "next/headers";
import { consumeRateLimitBuckets, releaseRateLimitReservations, removeExpiredRateLimitBuckets, type RateLimitBucket, type RateLimitResult } from "./rate-limit-store";

export const RATE_DEVICE_COOKIE = process.env.NODE_ENV === "production" ? "__Host-cvsu_rate_device" : "cvsu_rate_device";
const DEVICE_TTL_SECONDS = 180 * 24 * 60 * 60;
const validDevice = (value?: string): value is string => typeof value === "string" && /^[A-Za-z0-9_-]{43}$/.test(value);

type RequestLimit = { req: Request; account?: string };

export function rateLimitKey(value: string) {
  const secret = process.env.NEXTAUTH_SECRET;
  if (process.env.NODE_ENV === "production" && (!secret || secret.length < 32)) throw new Error("Rate limit unavailable");
  return crypto.createHmac("sha256", secret || "local-development-rate-limit").update(value).digest("hex");
}

export async function rateLimit(key: string, limit: number, windowMs: number, request?: RequestLimit, refundable = false): Promise<RateLimitResult> {
  if (!key || !Number.isSafeInteger(limit) || limit < 1 || limit > 10000 || !Number.isSafeInteger(windowMs) || windowMs < 1 || windowMs > 86400000) throw new Error("Invalid rate limit configuration");
  try {
    let buckets: RateLimitBucket[];
    if (request) {
      const jar = await cookies();
      const saved = jar.get(RATE_DEVICE_COOKIE)?.value;
      const device = validDevice(saved) ? saved : crypto.randomBytes(32).toString("base64url");
      if (!validDevice(saved)) jar.set(RATE_DEVICE_COOKIE, device, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/", maxAge: DEVICE_TTL_SECONDS });
      const account = request.account?.trim().toLowerCase().slice(0, 254);
      buckets = [
        { keyHash: rateLimitKey(JSON.stringify([key, "device", device])), limit },
        { keyHash: rateLimitKey(JSON.stringify([key, "ip", clientIp(request.req)])), limit: limit * 20 },
        ...(account ? [{ keyHash: rateLimitKey(JSON.stringify([key, "account", account])), limit }] : []),
      ];
    } else buckets = [{ keyHash: rateLimitKey(key), limit }];
    const attemptKeys = new Set(buckets.map(bucket => bucket.keyHash));
    if (refundable) buckets = [...buckets, ...buckets.map(bucket => ({ keyHash: rateLimitKey(JSON.stringify(["request-volume", bucket.keyHash])), limit: bucket.limit * 10 }))];
    const result = refundable ? await consumeRateLimitBuckets(buckets, windowMs, true) : await consumeRateLimitBuckets(buckets, windowMs);
    if (crypto.randomInt(10) === 0) await removeExpiredRateLimitBuckets().catch(() => {});
    if (!refundable || !result.ok) return result;
    if (!result.reservations) throw new Error("Rate limit unavailable");
    let released = false;
    return { ok: true, retryAfterSec: 0, release: async () => {
      if (released) return;
      released = true;
      await releaseRateLimitReservations(result.reservations!.filter(reservation => attemptKeys.has(reservation.keyHash)));
    } };
  } catch {
    return { ok: false, retryAfterSec: 30, unavailable: true };
  }
}

export function clientIp(req: Request): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd ? fwd.split(",")[0].trim() : req.headers.get("x-real-ip")) || "127.0.0.1";
}
