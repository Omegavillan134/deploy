import crypto from "crypto";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { db } from "@/lib/db";

import { matchesSessionBinding, SESSION_BINDING_COOKIE, SESSION_BINDING_PREFIX } from "./session-binding";

export const SESSION_COOKIE =
  process.env.NODE_ENV === "production" ? "__Host-cvsu_session" : "cvsu_session";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 7;
const hash = (t: string) => crypto.createHash("sha256").update(t).digest("hex");
const cacheForRender: typeof cache = typeof cache === "function" ? cache : (fn) => fn;

export async function createSession(
  userId: string,
  deviceId: string | null,
  ip: string | null,
  userAgent: string | null,
  bindingHash: string
): Promise<string> {
  const token = crypto.randomBytes(32).toString("base64url");
  await db.authSession.create({
    data: {
      userId,
      deviceId,
      tokenHash: hash(token),
      expiresAt: new Date(Date.now() + SESSION_TTL_MS),
      ip,
      userAgent,
      fpHash: bindingHash,
    },
  });
  return token;
}

export async function setSessionCookie(token: string, binding: string) {
  const options = {
    httpOnly: true,
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  };
  (await cookies()).set(SESSION_BINDING_COOKIE, binding, options);
  (await cookies()).set(SESSION_COOKIE, token, options);
}

export async function clearSessionCookie() {
  for (const name of [SESSION_COOKIE, SESSION_BINDING_COOKIE]) {
    (await cookies()).set(name, "", {
      httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
      path: "/", maxAge: 0, expires: new Date(0),
    });
  }
}

export async function currentSession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return db.authSession.findUnique({
    where: { tokenHash: hash(token) }, select: { id: true, userId: true, deviceId: true, device: { select: { trusted: true, userId: true } } },
  });
}

export const getSessionUser = cacheForRender(async function getSessionUser() {
  
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.authSession.findUnique({
    where: { tokenHash: hash(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date()) return null;

  
  if (session.fpHash?.startsWith(SESSION_BINDING_PREFIX)) {
    if (!matchesSessionBinding(session.fpHash, (await cookies()).get(SESSION_BINDING_COOKIE)?.value)) {
      await db.authSession.delete({ where: { id: session.id } }).catch(() => {});
      return null;
    }
  } else if (session.fpHash) {
    const h = (await headers());
    const ua = h.get("user-agent") ?? "";
    let ip = h.get("x-forwarded-for")?.split(",")[0].trim() ?? h.get("x-real-ip") ?? "127.0.0.1";
    if (ip === "::1" || ip === ":1") ip = "127.0.0.1";
    const fp = crypto.createHash("sha256").update([ua, h.get("accept-language") ?? "", ip].join("|")).digest("hex");
    if (fp !== session.fpHash) {
      const isLocal = ip === "127.0.0.1" || process.env.NODE_ENV !== "production";
      if (!isLocal) {
        await db.authSession.delete({ where: { id: session.id } }).catch(() => {});
        return null;
      }
    }
  }

  
  const day = 24 * 3600 * 1000;
  if (session.expiresAt.getTime() - Date.now() < 3 * day) {
    await db.authSession.update({
      where: { id: session.id },
      data: { expiresAt: new Date(Date.now() + 7 * day) },
    }).catch(() => {});
  }

  return session.user;
});

export async function destroySession() {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return;
  await db.authSession.deleteMany({ where: { tokenHash: hash(token) } });
  await clearSessionCookie();
}

export const publicUser = (u: {
  id: string; email: string; firstName: string; lastName: string;
  role: string; avatarUrl: string | null; studentNumber: string | null;
}) => ({
  id: u.id,
  email: u.email,
  firstName: u.firstName,
  lastName: u.lastName,
  role: u.role,
  avatarUrl: u.avatarUrl,
  studentNumber: u.studentNumber,
});
