export const VERIFICATION_TTL_MS = 10 * 60_000;
export const VERIFICATION_RESEND_MS = VERIFICATION_TTL_MS;
type PendingCode = { expiresAt: Date; attempts: number; consumedAt?: Date | null; createdAt?: Date };
export function activeVerification(record: PendingCode | null | undefined, now = Date.now()) {
  return !!record && !record.consumedAt && record.expiresAt.getTime() > now && record.attempts < 3;
}
export function verificationCooldown(record: { expiresAt?: Date } | null | undefined, now = Date.now()) {
  return record?.expiresAt ? Math.max(0, Math.ceil((record.expiresAt.getTime() - now) / 1000)) : 0;
}
