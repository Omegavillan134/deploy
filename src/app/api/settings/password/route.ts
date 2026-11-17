import { db } from "@/lib/db";
import { settingsAccess } from "@/lib/settings-access";
import { passwordChangeSchema } from "@/lib/settings";
import { rateLimit } from "@/lib/rate-limit";
import { hashPassword, verifyPassword } from "@/lib/password";
import { isBreachedPassword } from "@/lib/breach";
import { currentSession } from "@/lib/auth/session";

export async function POST(req: Request) {
  const user = await settingsAccess();
  if (user instanceof Response) return user;
  const current = await currentSession();
  if (!current || current.userId !== user.id) return Response.json({ error: "Sign in again to change your password." }, { status: 401 });
  const limit = await rateLimit("settings-password", 3, 15 * 60_000, { req, account: user.id });
  if (!limit.ok) return Response.json({ error: limit.unavailable ? "The service is temporarily unavailable. Please try again shortly." : `Too many attempts. Retry in ${limit.retryAfterSec}s.` },
    { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSec) } });
  const parsed = passwordChangeSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid password." }, { status: 400 });
  const account = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!account?.passwordHash || !await verifyPassword(parsed.data.currentPassword, account.passwordHash)) {
    return Response.json({ error: "The current password is incorrect." }, { status: 400 });
  }
  if (await isBreachedPassword(parsed.data.newPassword)) {
    return Response.json({ error: "That password appears in public data breaches. Choose another password." }, { status: 422 });
  }
  const passwordHash = hashPassword(parsed.data.newPassword);
  try {
    await db.$transaction(async tx => {
      const active = await tx.authSession.findFirst({ where: { id: current.id, userId: user.id, expiresAt: { gt: new Date() } }, select: { id: true } });
      if (!active) throw new Error("SESSION_ENDED");
      const changed = await tx.user.updateMany({
        where: { id: user.id, passwordHash: account.passwordHash }, data: { passwordHash },
      });
      if (!changed.count) throw new Error("PASSWORD_CHANGED");
      await tx.authSession.deleteMany({ where: { userId: user.id, id: { not: current.id } } });
      await tx.device.updateMany({ where: { userId: user.id, ...(current.deviceId ? { id: { not: current.deviceId } } : {}) }, data: { trusted: false } });
      await tx.otpCode.updateMany({ where: { userId: user.id, consumedAt: null }, data: { consumedAt: new Date() } });
    });
  } catch (error) {
    if (error instanceof Error && error.message === "SESSION_ENDED") return Response.json({ error: "Your session ended. Sign in again." }, { status: 401 });
    if (error instanceof Error && error.message === "PASSWORD_CHANGED") {
      return Response.json({ error: "Your password changed in another session. Sign in again." }, { status: 409 });
    }
    throw error;
  }
  return Response.json({ ok: true, signedOut: false });
}
