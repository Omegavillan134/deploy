import { verifyHuman } from "@/lib/human-check";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit, clientIp } from "@/lib/rate-limit";
import { enrollMethod, generateOtp, hashOtp, establishSession } from "@/lib/auth/common";
import { verifyPassword } from "@/lib/password";
import { sendMail, signinOtpEmail } from "@/lib/mailer";
import { securityEvent } from "@/lib/audit";
import { deviceFingerprint } from "@/lib/device";
import { publicUser } from "@/lib/auth/session";
import { activeVerification, verificationCooldown, VERIFICATION_TTL_MS } from "@/lib/auth/verification";

const schema = z.object({
  email: z.string().email(),
  password: z.string().min(1),
  rememberDevice: z.boolean().optional(),
  resend: z.boolean().default(false),
});

const BASE_LOCK_MS = 5 * 60_000;
const state = new Map<string, { fails: number; lockedUntil: number; lockMs: number }>();
setInterval(() => {
  const now = Date.now();
  for (const [k, v] of state) if (v.lockedUntil < now && v.fails === 0) state.delete(k);
}, 60_000).unref();

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function POST(req: Request) {
  const ip = clientIp(req);
  const body = await req.json().catch(() => null);
  const email = typeof body?.email === "string" ? body.email.toLowerCase().trim() : "";

  const rl = await rateLimit("login", 3, 5 * 60_000, { req }, true);
  if (!rl.ok)
    return Response.json({ error: rl.unavailable ? "The service is temporarily unavailable. Please try again shortly." : `Too many attempts. Retry in ${rl.retryAfterSec}s.` }, { status: rl.unavailable ? 503 : 429, headers: { "Retry-After": String(rl.retryAfterSec) } });

  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return Response.json({ error: "Invalid email or password." }, { status: 400 });

  const humanError = await verifyHuman(req, body?.humanToken, "login");
  if (humanError) return humanError;
  const accountLimit = await rateLimit(JSON.stringify(["login", "account", email.trim().toLowerCase()]), 3, 5 * 60_000, undefined, true);
  if (!accountLimit.ok) return Response.json({ error: accountLimit.unavailable ? "The service is temporarily unavailable. Please try again shortly." : `Too many attempts. Retry in ${accountLimit.retryAfterSec}s.` }, { status: accountLimit.unavailable ? 503 : 429, headers: { "Retry-After": String(accountLimit.retryAfterSec) } });

  const key = `${ip}|${email}`;
  const entry = state.get(key) ?? { fails: 0, lockedUntil: 0, lockMs: BASE_LOCK_MS };

  if (entry.lockedUntil > Date.now()) {
    const retry = Math.ceil((entry.lockedUntil - Date.now()) / 1000);
    return Response.json(
      { error: `Account temporarily locked. Try again in ${retry}s.` },
      { status: 423 }
    );
  }

  const user = await db.user.findUnique({ where: { email } });
  const passwordMatches = await verifyPassword(parsed.data.password, user?.passwordHash || "scrypt:" + "0".repeat(32) + ":" + "0".repeat(128));
  const valid = Boolean(user?.passwordHash) && passwordMatches;

  if (!user || !valid) {
    entry.fails += 1;
    if (entry.fails >= 3) {
      entry.lockedUntil = Date.now() + entry.lockMs;
      entry.lockMs = Math.min(entry.lockMs * 2, 60 * 60_000);
      await securityEvent("ACCOUNT_LOCKED", { req,
        userId: user?.id,
        ip,
        detail: `${email} locked ${entry.lockMs / 1000}s after fails`,
      });
      entry.fails = 0;
    }
    state.set(key, entry);
    await securityEvent("FAILED_LOGIN", { req, userId: user?.id, ip, detail: email });
    await sleep(Math.min(300 * (entry.fails || 1), 3000));
    return Response.json(
      {
        error: "Invalid email or password.",
      },
      { status: 401 }
    );
  }

  try { await rl.release?.(); await accountLimit.release?.(); }
  catch { return Response.json({ error: "The service is temporarily unavailable. Please try again shortly." }, { status: 503 }); }

  state.delete(key);

  if (user.role === "TEACHER" && !user.approved)
    return Response.json(
      {
        error: "Your teacher account is awaiting admin approval. Please contact your administrator.",
      },
      { status: 403 }
    );

  const fp = deviceFingerprint(req, ip);
  const trusted = await db.device.findUnique({
    where: { userId_fingerprint: { userId: user.id, fingerprint: fp } },
  });
  if (trusted?.trusted) {
    await db.device.update({
      where: { id: trusted.id },
      data: { lastSeenAt: new Date() },
    });
    await enrollMethod(user.id, "PASSWORD");
    await establishSession(req, user.id, true);
    return Response.json({
      ok: true,
      email,
      requiresVerification: false,
      trustedDevice: true,
      user: publicUser(user),
    });
  }

  const pending = await db.otpCode.findFirst({ where: { userId: user.id, purpose: "LOGIN", consumedAt: null }, orderBy: { createdAt: "desc" } });
  if (!parsed.data.resend && activeVerification(pending)) {
    return Response.json({ ok: true, email, requiresVerification: true, reused: true, expiresAt: pending!.expiresAt.toISOString(), resendAfterSec: verificationCooldown(pending) });
  }
  const retry = verificationCooldown(pending);
  if (retry > 0) return Response.json({ error: `Please wait ${retry}s before requesting another code.`, retryAfterSec: retry }, { status: 429 });

  await db.otpCode.updateMany({
    where: { userId: user.id, purpose: "LOGIN", consumedAt: null },
    data: { consumedAt: new Date() },
  });

  const code = generateOtp();
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);
  await db.otpCode.create({
    data: {
      userId: user.id,
      codeHash: hashOtp(code),
      channel: "email",
      purpose: "LOGIN",
      expiresAt,
    },
  });
  try { await sendMail(email, "Your CVSU LMS verification code", signinOtpEmail(code)); } catch {
    await db.otpCode.updateMany({ where: { userId: user.id, purpose: "LOGIN", codeHash: hashOtp(code), consumedAt: null }, data: { consumedAt: new Date(), expiresAt: new Date() } });
    return Response.json({ error: "Could not deliver the verification email. Please try again." }, { status: 503 });
  }
  await enrollMethod(user.id, "PASSWORD");

  return Response.json({
    ok: true,
    email,
    requiresVerification: true,
    resendAfterSec: 600,
    expiresAt: expiresAt.toISOString(),
    ...(process.env.NODE_ENV !== "production" && process.env.ALLOW_DEVCODES === "true" ? { devCode: code } : {}),
  });
}
