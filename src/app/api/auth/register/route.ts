import { verifyHuman } from "@/lib/human-check";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { sendMail, verifyOtpEmail } from "@/lib/mailer";
import { generateOtp, hashOtp } from "@/lib/auth/common";
import { hashPassword, verifyPassword } from "@/lib/password";
import { isBreachedPassword } from "@/lib/breach";
import { activeVerification, verificationCooldown, VERIFICATION_TTL_MS } from "@/lib/auth/verification";
import { requireStudentNumber, studentNumberSchema } from "@/lib/registration-identity";
import { agreementFields } from "@/lib/legal";

const ALLOWED_DOMAIN = "cvsu.edu.ph";

const schema = z.object({
  ...agreementFields,
  firstName: z.string().min(1).max(60),
  lastName: z.string().min(1).max(60),
  email: z
    .string()
    .email()
    .max(120)
    .refine((e) => e.toLowerCase().endsWith(`@${ALLOWED_DOMAIN}`), {
      message: `Use your official @${ALLOWED_DOMAIN} email address.`,
    }),
  password: z
    .string()
    .min(10, "Password must be at least 10 characters")
    .max(72)
    .refine((p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p), {
      message: "Password must include uppercase, lowercase, and a number",
    }),
  role: z.enum(["STUDENT", "TEACHER"]).default("STUDENT"),
  studentNumber: studentNumberSchema,
  resend: z.boolean().default(false),
}).superRefine(requireStudentNumber);


function registrationAccepted(email: string) {
  return Response.json({ ok: true, email, requiresVerification: true, expiresAt: new Date(Date.now() + VERIFICATION_TTL_MS).toISOString(), resendAfterSec: 600 });
}

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const rateEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const rl = await rateLimit("register", 3, 10 * 60_000, { req });
  if (!rl.ok)
    return Response.json({ error: rl.unavailable ? "The service is temporarily unavailable. Please try again shortly." : `Too many attempts. Retry in ${rl.retryAfterSec}s.` }, { status: rl.unavailable ? 503 : 429, headers: { "Retry-After": String(rl.retryAfterSec) } });

  const parsed = schema.safeParse(body);
  if (!parsed.success)
    return Response.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid registration details." },
      { status: 400 }
    );

  const humanError = await verifyHuman(req, body?.humanToken, "register");
  if (humanError) return humanError;
  const accountLimit = await rateLimit(JSON.stringify(["register", "account", rateEmail.trim().toLowerCase()]), 3, 10 * 60_000);
  if (!accountLimit.ok) return Response.json({ error: accountLimit.unavailable ? "The service is temporarily unavailable. Please try again shortly." : `Too many attempts. Retry in ${accountLimit.retryAfterSec}s.` }, { status: accountLimit.unavailable ? 503 : 429, headers: { "Retry-After": String(accountLimit.retryAfterSec) } });

  if (await isBreachedPassword(parsed.data.password))
    return Response.json(
      { error: "That password appears in public data breaches. Please pick a different one." },
      { status: 422 }
    );

  const email = parsed.data.email.toLowerCase();
  const studentNumber = parsed.data.role === "STUDENT" ? parsed.data.studentNumber!.trim() : null;
  const exists = await db.user.findUnique({ where: { email } });
  if (exists) {
    await verifyPassword(parsed.data.password, "scrypt:" + "0".repeat(32) + ":" + "0".repeat(128));
    return registrationAccepted(email);
  }

  const pending = await db.pendingRegistration.findUnique({ where: { email } });
  if (activeVerification(pending)) {
    if (!await verifyPassword(parsed.data.password, pending!.passwordHash))
      return registrationAccepted(email);
    if (!parsed.data.resend) {
      await db.pendingRegistration.update({ where: { email }, data: { firstName: parsed.data.firstName, lastName: parsed.data.lastName, role: parsed.data.role, studentNumber } });
      return Response.json({ ok: true, email, requiresVerification: true, reused: true, expiresAt: pending!.expiresAt.toISOString(), resendAfterSec: verificationCooldown(pending) });
    }
  }
  const retry = verificationCooldown(pending);
  if (retry > 0) return Response.json({ error: `Please wait ${retry}s before requesting another code.`, retryAfterSec: retry }, { status: 429 });

  const code = generateOtp();
  const passwordHash = hashPassword(parsed.data.password);
  const expiresAt = new Date(Date.now() + VERIFICATION_TTL_MS);

  await db.pendingRegistration.upsert({
    where: { email },
    update: {
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      passwordHash,
      role: parsed.data.role,
      studentNumber,
      codeHash: hashOtp(code),
      expiresAt,
      attempts: 0,
    },
    create: {
      email,
      firstName: parsed.data.firstName,
      lastName: parsed.data.lastName,
      passwordHash,
      role: parsed.data.role,
      studentNumber,
      codeHash: hashOtp(code),
      expiresAt,
    },
  });

  try { await sendMail(email, "Verify your CVSU LMS account", verifyOtpEmail(code)); } catch {
    await db.pendingRegistration.updateMany({ where: { email, codeHash: hashOtp(code) }, data: { expiresAt: new Date() } });
    return Response.json({ error: "Could not deliver the verification email. Please try again." }, { status: 503 });
  }

  return Response.json({
    ok: true,
    email,
    requiresVerification: true,
    expiresAt: expiresAt.toISOString(),
    resendAfterSec: 600,
    
    ...(process.env.NODE_ENV !== "production" && process.env.ALLOW_DEVCODES === "true" ? { devCode: code } : {}),
  });
}
