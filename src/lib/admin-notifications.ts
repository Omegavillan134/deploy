import { createHash } from "crypto";
import { isIP } from "net";
import { db } from "./db";

async function deliver(key: string, title: string, body: string, link: string) {
  const admins = await db.user.findMany({ where: { role: "ADMIN", approved: true }, select: { id: true } });
  if (!admins.length) return;
  await db.notification.createMany({
    data: admins.map(admin => ({ id: `admin-notice:${key}:${admin.id}`, userId: admin.id, title, body, link })),
    skipDuplicates: true,
  });
}

export async function notifyTeacherApproval(teacher: { id: string; firstName: string; lastName: string; email: string }) {
  await deliver(`teacher:${teacher.id}`, "Teacher approval required",
    `${teacher.firstName} ${teacher.lastName} (${teacher.email}) verified their email and is awaiting account approval.`,
    "/dashboard/admin/users");
}

export async function notifySecurityAlert(type: string, context: { userId?: string; ip?: string }, now = new Date()) {
  if (type !== "ACCOUNT_LOCKED" && type !== "OTP_LOCKED") return;
  const account = context.userId ? await db.user.findUnique({ where: { id: context.userId }, select: { email: true } }) : null;
  const ip = context.ip && isIP(context.ip) ? context.ip : "Not recorded";
  const subject = createHash("sha256").update(JSON.stringify([type, context.userId ?? "unknown", ip])).digest("hex");
  const bucket = Math.floor(now.getTime() / (15 * 60_000));
  const reason = type === "ACCOUNT_LOCKED" ? "Repeated failed sign-ins caused a temporary account lock." : "Repeated incorrect verification codes caused a temporary verification lock.";
  await deliver(`security:${subject}:${bucket}`, type === "ACCOUNT_LOCKED" ? "Security alert: Account locked" : "Security alert: Verification locked",
    `${account?.email ?? "An unrecognized account"}: ${reason} IP address: ${ip}.`, "/dashboard/admin/security");
}
