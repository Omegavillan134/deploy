export async function sessionHasExpired(signal?: AbortSignal): Promise<boolean> {
  try {
    const response = await fetch("/api/auth/me", { credentials: "same-origin", cache: "no-store", signal });
    return response.status === 401;
  } catch { return false; }
}
