export async function sendMail(to: string, subject: string, html: string) {
  const production = process.env.NODE_ENV === "production";
  const devLog = () => {
    if (!production) console.log(`[mail:dev] to=${to} subject="${subject}"\n${html}`);
  };
  const urls = (process.env.MAIL_WEBHOOK_URL ?? "").split(",").map(u => u.trim()).filter(Boolean);
  if (!urls.length) {
    if (production) throw new Error("Email delivery is temporarily unavailable.");
    devLog();
    return;
  }
  for (const url of urls) {
    try {
      if (production && new URL(url).protocol !== "https:") throw new Error("HTTPS required");
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: AbortSignal.timeout(10000),
        body: JSON.stringify({ secret: process.env.MAIL_WEBHOOK_SECRET ?? "", to, subject, html, from: process.env.EMAIL_FROM ?? "CVSU LMS" }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data?.ok !== true) throw new Error("Delivery failed");
      return;
    } catch {
      console.error("[mail] Email relay delivery failed.");
    }
  }
  if (production) throw new Error("Email delivery is temporarily unavailable.");
  devLog();
}

export const signinOtpEmail = (code: string) => `
  <div style="font-family:sans-serif;max-width:420px;margin:auto;padding:32px;border:1px solid #c8e6c9;border-radius:16px">
    <h2 style="color:#1b5e20;margin:0 0 8px">Your CVSU LMS sign-in code</h2>
    <p style="color:#5f6b76;font-size:14px">Enter this one-time code to sign in. It expires in 10 minutes.</p>
    <p style="font-size:32px;letter-spacing:8px;font-weight:700;color:#2e7d32">${code}</p>
    <p style="color:#9aa5ad;font-size:12px">If you did not request this code, you can ignore this email.</p>
  </div>`;

export const verifyOtpEmail = (code: string) => `
  <div style="font-family:sans-serif;max-width:420px;margin:auto;padding:32px;border:1px solid #c8e6c9;border-radius:16px">
    <h2 style="color:#1b5e20;margin:0 0 8px">Verify your CVSU LMS account</h2>
    <p style="color:#5f6b76;font-size:14px">Welcome! Enter this 6-digit code to activate your account. It expires in 10 minutes.</p>
    <p style="font-size:32px;letter-spacing:8px;font-weight:700;color:#2e7d32">${code}</p>
    <p style="color:#9aa5ad;font-size:12px">If you did not create an account, you can ignore this email.</p>
  </div>`;

