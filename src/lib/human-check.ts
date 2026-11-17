export async function verifyHuman(req: Request, token: unknown, action: string): Promise<Response | null> {
  const secret = process.env.TURNSTILE_SECRET_KEY;
  const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
  const productionTestKey = process.env.NODE_ENV === "production" && [secret, siteKey].some(value => value && /^[123]x0{10}/.test(value));
  if (!secret || !siteKey || productionTestKey) {
    if (process.env.NODE_ENV !== "production" && !secret && !siteKey) return null;
    return Response.json({ error: "Security verification is temporarily unavailable. Please try again later." }, { status: 503 });
  }
  if (typeof token !== "string" || !token || token.length > 2048) return Response.json({ error: "Complete the security check and try again." }, { status: 403 });
  try {
    const configuredHost = new URL(process.env.NEXTAUTH_URL || req.url).hostname.toLowerCase();
    if (process.env.NODE_ENV === "production" && !process.env.NEXTAUTH_URL) throw new Error("Unavailable");
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", {
      method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({ secret, response: token }), signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) throw new Error("Unavailable");
    const data = await res.json();
    if (data.success !== true || data.action !== action || typeof data.hostname !== "string" || data.hostname.toLowerCase() !== configuredHost) {
      return Response.json({ error: "Security check expired or failed. Please try again." }, { status: 403 });
    }
    return null;
  } catch {
    return Response.json({ error: "Security verification is temporarily unavailable. Please try again later." }, { status: 503 });
  }
}
