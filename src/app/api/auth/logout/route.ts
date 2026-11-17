import { z } from "zod";
import { currentSession, destroySession, getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import { deviceFingerprint, deviceName } from "@/lib/device";
import { clientIp } from "@/lib/rate-limit";

const schema = z.object({ rememberDevice: z.boolean().optional() }).strict();
export async function POST(req: Request) {
  const parsed = schema.safeParse(req.body ? await req.json().catch(() => null) : {});
  if (!parsed.success) return Response.json({ error: "Invalid logout request." }, { status: 400 });
  try {
    if (parsed.data.rememberDevice !== undefined) {
      const user = await getSessionUser();
      if (!user) { await destroySession(); return Response.json({ ok: true }); }
      const session = await currentSession();
      if (!session || session.userId !== user.id) return Response.json({ error: "Sign in first." }, { status: 401 });
      const fingerprint = deviceFingerprint(req, clientIp(req));
      if (parsed.data.rememberDevice) {
        await db.device.upsert({ where: { userId_fingerprint: { userId: user.id, fingerprint } },
          update: { trusted: true, lastSeenAt: new Date(), name: deviceName(req.headers.get("user-agent")) },
          create: { userId: user.id, fingerprint, trusted: true, name: deviceName(req.headers.get("user-agent")) },
        });
      } else {
        const devices = await db.device.findMany({ where: { userId: user.id, OR: [{ fingerprint }, ...(session.deviceId ? [{ id: session.deviceId }] : [])] }, select: { id: true } });
        if (devices.length) {
          const ids = devices.map(device => device.id);
          await db.$transaction(async tx => {
            await tx.device.updateMany({ where: { userId: user.id, id: { in: ids } }, data: { trusted: false } });
            await tx.authSession.deleteMany({ where: { userId: user.id, deviceId: { in: ids } } });
          });
        }
      }
    }
    await destroySession();
    return Response.json({ ok: true });
  } catch { return Response.json({ error: "Could not finish logging out. Please try again." }, { status: 500 }); }
}
