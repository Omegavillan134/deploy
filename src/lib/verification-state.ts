export type VerificationPurpose = "LOGIN" | "REGISTER" | "RESET_PASSWORD";
type StorageLike = Pick<Storage, "getItem" | "setItem" | "removeItem">;
export const VERIFICATION_DURATION_MS = 600_000;
const key = (purpose: VerificationPurpose, email: string) => `cvsu-verification:${purpose}:${email.trim().toLowerCase()}`;
function tabStorage(storage?: StorageLike) { return storage ?? (typeof window !== "undefined" ? window.sessionStorage : undefined); }
export function verificationRemaining(expiresAt: number, now = Date.now()) { return Math.max(0, Math.ceil((expiresAt - now) / 1000)); }
export function readVerificationDeadline(purpose: VerificationPurpose, email: string, storage?: StorageLike, now = Date.now()) {
  try {
    const expiresAt = Number(tabStorage(storage)?.getItem(key(purpose, email)) ?? 0);
    return Number.isFinite(expiresAt) && expiresAt > now ? expiresAt : 0;
  } catch { return 0; }
}
export function beginVerification(purpose: VerificationPurpose, email: string, expiry?: string, storage?: StorageLike, now = Date.now()) {
  const explicit = expiry ? new Date(expiry).getTime() : NaN;
  const expiresAt = Number.isFinite(explicit) ? explicit : readVerificationDeadline(purpose, email, storage, now) || now + VERIFICATION_DURATION_MS;
  try { tabStorage(storage)?.setItem(key(purpose, email), String(expiresAt)); } catch {}
  return expiresAt;
}
export function clearVerification(purpose: VerificationPurpose, email: string, storage?: StorageLike) {
  try { tabStorage(storage)?.removeItem(key(purpose, email)); } catch {}
}
