import { z } from "zod";
import { db } from "@/lib/db";
import { settingsAccess } from "@/lib/settings-access";
import { clearSessionCookie, currentSession } from "@/lib/auth/session";

const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("signOutSession"), id: z.string().min(1) }).strict(),
  z.object({ action: z.literal("signOutOthers") }).strict(),
  z.object({ action: z.literal("forgetDevice"), id: z.string().min(1) }).strict(),
]);
export async function POST(req: Request) {
  const user = await settingsAccess();
  if (user instanceof Response) return user;
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid security action." }, { status: 400 });
  const current = await currentSession();
  if (!current || current.userId !== user.id) return Response.json({ error: "Not found." }, { status: 404 });
  let signedOut = false;
  if (parsed.data.action === "signOutSession") {
    const result = await db.authSession.deleteMany({ where: { id: parsed.data.id, userId: user.id } });
    if (!result.count) return Response.json({ error: "Session not found." }, { status: 404 });
    signedOut = parsed.data.id === current.id;
  } else if (parsed.data.action === "signOutOthers") {
    await db.authSession.deleteMany({ where: { userId: user.id, id: { not: current.id } } });
  } else {
    const deviceId = parsed.data.id;
    const result = await db.$transaction(async tx => {
      const device = await tx.device.updateMany({ where: { id: deviceId, userId: user.id }, data: { trusted: false } });
      if (!device.count) return null;
      const session = await tx.authSession.findFirst({ where: { id: current.id, userId: user.id, deviceId }, select: { id: true } });
      await tx.authSession.deleteMany({ where: { userId: user.id, deviceId } });
      return { signedOut: !!session };
    });
    if (!result) return Response.json({ error: "Device not found." }, { status: 404 });
    signedOut = result.signedOut;
  }
  if (signedOut) await clearSessionCookie();
  return Response.json({ ok: true, signedOut });
}
