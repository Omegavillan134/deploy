import crypto from "crypto";
import { db } from "@/lib/db";
import { deviceFingerprint, deviceName } from "@/lib/device";
import { createSession, setSessionCookie } from "./session";
import { cookies } from "next/headers";
import { hashSessionBinding, isSessionBinding, newSessionBinding, SESSION_BINDING_COOKIE } from "./session-binding";
import { clientIp } from "@/lib/rate-limit";

export async function establishSession(
  req: Request,
  userId: string,
  rememberDevice: boolean
) {
  const ip = clientIp(req);
  const ua = req.headers.get("user-agent");

  let deviceId: string | null = null;
  if (rememberDevice) {
    const fingerprint = deviceFingerprint(req, ip);
    const device = await db.device.upsert({
      where: { userId_fingerprint: { userId, fingerprint } },
      update: { trusted: true, lastSeenAt: new Date(), name: deviceName(ua) },
      create: { userId, fingerprint, name: deviceName(ua), trusted: true },
    });
    deviceId = device.id;
  }

  const existingBinding = (await cookies()).get(SESSION_BINDING_COOKIE)?.value;
  const binding = isSessionBinding(existingBinding) ? existingBinding : newSessionBinding();
  const token = await createSession(userId, deviceId, ip, ua, hashSessionBinding(binding));
  await setSessionCookie(token, binding);
}

export async function enrollMethod(userId: string, method: "PASSWORD" | "OTP") {
  await db.authMethodEnrollment.upsert({
    where: { userId_method: { userId, method } },
    update: { enabled: true },
    create: { userId, method },
  });
}

export const hashOtp = (code: string) =>
  crypto.createHash("sha256").update(code).digest("hex");

export const generateOtp = () =>
  crypto.randomInt(0, 1_000_000).toString().padStart(6, "0");
