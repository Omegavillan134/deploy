import { verifyHuman } from "@/lib/human-check";
import { z } from "zod";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { hashOtp, establishSession, enrollMethod } from "@/lib/auth/common";
import { publicUser } from "@/lib/auth/session";
import { notifyTeacherApproval } from "@/lib/admin-notifications";
import { agreementFields } from "@/lib/legal";

const schema = z.object({
  ...agreementFields,
  email: z.string().email(),
  code: z.string().length(6),
});

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const rateEmail = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const rl = await rateLimit("register-verify", 3, 10 * 60_000, { req });
  if (!rl.ok)
    return Response.json(
      {
        error: rl.unavailable
          ? "The service is temporarily unavailable. Please try again shortly."
          : `Too many attempts. Retry in ${rl.retryAfterSec}s.`,
      },
      { status: rl.unavailable ? 503 : 429, headers: { "Retry-After": String(rl.retryAfterSec) } },
    );

  const parsed = schema.safeParse(body);
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Check your verification details." }, { status: 400 });

  const humanError = await verifyHuman(req, body?.humanToken, "register");
  if (humanError) return humanError;
  const accountLimit = await rateLimit(
    JSON.stringify(["register-verify", "account", rateEmail.trim().toLowerCase()]),
    3,
    10 * 60_000,
  );
  if (!accountLimit.ok)
    return Response.json(
      {
        error: accountLimit.unavailable
          ? "The service is temporarily unavailable. Please try again shortly."
          : `Too many attempts. Retry in ${accountLimit.retryAfterSec}s.`,
      },
      {
        status: accountLimit.unavailable ? 503 : 429,
        headers: { "Retry-After": String(accountLimit.retryAfterSec) },
      },
    );

  const email = parsed.data.email.toLowerCase();
  const pending = await db.pendingRegistration.findUnique({ where: { email } });

  const invalid =
    !pending ||
    pending.expiresAt <= new Date() ||
    pending.attempts >= 3 ||
    pending.codeHash !== hashOtp(parsed.data.code);

  if (invalid) {
    if (pending && pending.attempts < 3)
      await db.pendingRegistration.update({
        where: { id: pending.id },
        data: { attempts: { increment: 1 } },
      });
    return Response.json({ error: "Invalid or expired code." }, { status: 401 });
  }

  const exists = await db.user.findUnique({ where: { email } });
  if (exists) {
    await db.pendingRegistration.delete({ where: { id: pending.id } });
    return Response.json({ error: "An account with this email already exists." }, { status: 409 });
  }

  if (pending.role === "STUDENT" && !pending.studentNumber?.trim())
    return Response.json(
      { error: "Enter your Student ID in your registration details before verifying." },
      { status: 400 },
    );

  const result = await db
    .$transaction(async (tx) => {
      const claimed = await tx.pendingRegistration.deleteMany({
        where: {
          id: pending.id,
          email,
          codeHash: pending.codeHash,
          expiresAt: { gt: new Date() },
          attempts: { lt: 3 },
        },
      });
      if (claimed.count !== 1) return null;
      return tx.user.create({
        data: {
          email,
          firstName: pending.firstName,
          lastName: pending.lastName,
          passwordHash: pending.passwordHash,
          role: pending.role,
          studentNumber: pending.role === "STUDENT" ? pending.studentNumber!.trim() : null,
          approved: pending.role === "STUDENT",
          agreement: { create: { termsVersion: parsed.data.termsVersion, privacyVersion: parsed.data.privacyVersion, acceptedAt: new Date() } },
        },
      });
    })
    .then((user) => ({ user, conflict: false }))
    .catch((error: unknown) => {
      if (error && typeof error === "object" && "code" in error && error.code === "P2002")
        return { user: null, conflict: true };
      throw error;
    });
  if (result.conflict)
    return Response.json(
      { error: "An account with these details already exists. Sign in or contact an administrator." },
      { status: 409 },
    );
  const user = result.user;
  if (!user) return Response.json({ error: "Invalid or expired code." }, { status: 401 });
  await enrollMethod(user.id, "PASSWORD");

  if (user.role === "TEACHER") {
    await notifyTeacherApproval(user).catch(() => {});
    return Response.json({ ok: true, awaitingApproval: true, userId: user.id }, { status: 201 });
  }

  await establishSession(req, user.id, true);
  return Response.json({ ok: true, user: publicUser(user) }, { status: 201 });
}
