import { db } from "@/lib/db";
import { clientIp } from "./rate-limit";
import { deviceName } from "./device";
import { notifySecurityAlert } from "./admin-notifications";

export async function audit(actorId: string | null, action: string, target?: string, meta?: object, req?: Request) {
  await db.auditLog.create({
    data: { actorId, action, target, meta, ip: req ? clientIp(req) : null },
  }).catch(() => {});
}

export async function securityEvent(type: string, opts: { userId?: string; ip?: string; detail?: string; req?: Request }) {
  const userAgent = opts.req?.headers.get("user-agent");
  const detail = opts.req
    ? JSON.stringify({ securityContext: 1, detail: opts.detail ?? null, device: userAgent ? deviceName(userAgent) : null })
    : opts.detail;
  const event = await db.securityEvent.create({ data: { type, userId: opts.userId, ip: opts.ip, detail } }).catch(() => null);
  if (event) await notifySecurityAlert(type, { userId: opts.userId, ip: opts.ip }).catch(() => {});
}
