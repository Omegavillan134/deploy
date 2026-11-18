"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import Icon from "@/components/ui/Icon";
import Image from "next/image";
import VerificationCodeField from "@/components/auth/VerificationCodeField";
import useVerificationCountdown from "./useVerificationCountdown";
import { clearVerification } from "@/lib/verification-state";
import HumanCheck, { useHumanCheck } from "@/components/auth/HumanCheck";
import AuthSubmitButton from "@/components/auth/AuthSubmitButton";
import AuthToolbar from "@/components/auth/AuthToolbar";
import styles from "./AuthLayout.module.css";

const passwordSchema = z.object({
  email: z.string().email("Enter a valid email address"),
  password: z.string().min(8, "At least 8 characters"),
});
const codeSchema = z.object({ code: z.string().length(6, "Enter the 6-digit code") });

async function post(url: string, body: unknown) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error ?? "Something went wrong. Try again.");
  return data;
}

export default function LoginCard() {
  const [sessionExpired, setSessionExpired] = useState(false);
  useEffect(() => { setSessionExpired(new URL(window.location.href).searchParams.get("reason") === "session-expired"); }, []);
  const router = useRouter();
  const human = useHumanCheck();
  const [step, setStep] = useState<"password" | "code">("password");
  const [pendingEmail, setPendingEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [transitionPending, startTransition] = useTransition();
  const busy = submitting || transitionPending;
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [rememberDevice, setRememberDevice] = useState(false);
  const { resendIn, startCountdown } = useVerificationCountdown();
  const pendingLogin = useRef<{ email: string; password: string; expiresAt: number } | null>(null);

  const passForm = useForm({ resolver: zodResolver(passwordSchema), defaultValues: { email: "", password: "" } });
  const codeForm = useForm({ resolver: zodResolver(codeSchema), defaultValues: { code: "" } });

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setSubmitting(true);
    setError(null);
    try { await fn(); } catch (e) { setError(e instanceof Error ? e.message : "Something went wrong."); }
    finally { human.reset(); setSubmitting(false); }
  };

  const onPassword = passForm.handleSubmit((v) =>
    run(async () => {
      const active = pendingLogin.current;
      if (active && active.email === v.email.trim().toLowerCase() && active.password === v.password && active.expiresAt > Date.now()) {
        setPendingEmail(v.email);
        startCountdown("LOGIN", v.email, new Date(active.expiresAt).toISOString());
        startTransition(() => setStep("code"));
        return;
      }
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...v,
          humanToken: human.token,
          rememberDevice: rememberDevice,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Something went wrong. Try again.");
      }
      if (data.trustedDevice || data.requiresVerification === false) {
        startTransition(() => { router.push("/dashboard"); router.refresh(); });
        return;
      }
      if (!data.reused || pendingEmail.toLowerCase() !== v.email.toLowerCase()) codeForm.reset({ code: "" });
      setPendingEmail(v.email);
      startTransition(() => setStep("code"));
      const until = startCountdown("LOGIN", v.email, data.expiresAt);
      pendingLogin.current = { email: v.email.trim().toLowerCase(), password: v.password, expiresAt: until };
    })
  );

  const onVerify = codeForm.handleSubmit((v) =>
    run(async () => {
      await post("/api/auth/otp/verify", { email: pendingEmail, code: v.code, rememberDevice: rememberDevice, humanToken: human.token });
      clearVerification("LOGIN", pendingEmail); pendingLogin.current = null;
      startTransition(() => { router.push("/dashboard"); router.refresh(); });
    })
  );

  const resend = async () => {
    if (resendIn > 0) return;
    await run(async () => {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...passForm.getValues(),
          resend: true,
          humanToken: human.token,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error ?? "Something went wrong. Try again.");
      }
      const until = startCountdown("LOGIN", pendingEmail, data.expiresAt);
      pendingLogin.current = { email: pendingEmail.trim().toLowerCase(), password: passForm.getValues("password"), expiresAt: until };
      codeForm.reset({ code: "" });
    });
  };

  return (
    <div className={styles.frame}>
      <AuthToolbar />
      <div className={`card ${styles.card}`}>
      <div className={styles.content}>
        <div className={styles.brand}>
          <Image src="/logo.png" alt="" width={44} height={44} className={styles.brandMark} priority />
          <span className="leading-tight">
            <span className="block text-lg font-extrabold text-forest-900 tracking-tight">CVSU LMS</span>
          </span>
        </div>

        <h1 className="text-2xl font-extrabold text-forest-900 tracking-tight">
          {step === "password" ? "Welcome back" : "Verify your school email"}
        </h1>
        {sessionExpired && <p role="status" className="mt-3 rounded-lg border border-mint-100 bg-mint-50 p-3 text-sm text-ink">Your session has ended. Please sign in again.</p>}
        {step === "code" && <p className="text-sm text-ink-soft mt-1.5">We sent a 6-digit verification code to {pendingEmail}.</p>}

        <div className="flex items-center gap-2 mt-5 mb-5">
          <span className={`h-1.5 flex-1 rounded-full ${step === "password" ? "bg-forest-700" : "bg-mint-100"}`} />
          <span className={`h-1.5 flex-1 rounded-full ${step === "code" ? "bg-forest-700" : "bg-mint-100"}`} />
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 border border-red-100 rounded-xl px-4 py-3 mb-5">{error}</p>
        )}

        {step === "password" ? (
          <form onSubmit={onPassword} className="space-y-5" noValidate>
            <div>
              <label htmlFor="email" className="text-xs font-bold text-ink mb-2 block">Email address</label>
              <input id="email" type="email" autoComplete="username" placeholder="you@cvsu.edu.ph" className="input-field !bg-white" {...passForm.register("email")} />
              {passForm.formState.errors.email && <p className="text-xs text-red-600 mt-1.5">{String(passForm.formState.errors.email.message)}</p>}
            </div>
            <div>
              <label htmlFor="password" className="text-xs font-bold text-ink mb-2 block">Password</label>
              <div className={styles.passwordField}>
                <input id="password" type={showPassword ? "text" : "password"} autoComplete="current-password" placeholder="Enter your password" className="input-field !bg-white" {...passForm.register("password")} />
                <button type="button" className={styles.passwordToggle} aria-label={showPassword ? "Hide password" : "Show password"} aria-controls="password" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}><Icon name={showPassword ? "visibility_off" : "visibility"} /></button>
              </div>
              {passForm.formState.errors.password && <p className="text-xs text-red-600 mt-1.5">{String(passForm.formState.errors.password.message)}</p>}
            </div>
            <label className="flex items-center gap-2 text-xs text-ink-soft select-none">
              <input
                type="checkbox"
                className="h-5 w-5 shrink-0 rounded border-mint-300 accent-forest-800 text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-800 focus-visible:ring-offset-2"
                checked={rememberDevice}
                onChange={(e) => setRememberDevice(e.target.checked)}
              />
              Remember this device
            </label>
            <HumanCheck key={`${step}-${human.version}`} action="login" onToken={human.setToken} />
            <AuthSubmitButton disabled={!human.ready} busy={busy} loadingText="Verifying…">Continue</AuthSubmitButton>

          </form>
        ) : (
          <form onSubmit={onVerify} className="space-y-5" noValidate>
            <VerificationCodeField {...codeForm.register("code")} disabled={busy} autoFocus error={codeForm.formState.errors.code?.message} />
            <HumanCheck key={`${step}-${human.version}`} action="login" onToken={human.setToken} />
            <AuthSubmitButton disabled={!human.ready} busy={busy} loadingText="Verifying…">Verify &amp; sign in</AuthSubmitButton>
            <div className="flex items-center justify-between text-xs">
              <button type="button" onClick={() => { setStep("password"); setError(null); }} className="font-bold text-forest-700 hover:underline">
                ← Back
              </button>
              <button type="button" onClick={resend} disabled={busy || resendIn > 0 || !human.ready} className="font-bold text-forest-700 hover:underline disabled:opacity-50">
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
              </button>
            </div>
          </form>
        )}

        {step === "password" && (
          <>
            <p className="text-center text-xs text-ink-soft mt-6">
              Don&apos;t have an account?{" "}
              <Link href="/register" className="font-bold text-forest-700 hover:underline">Create an account</Link>
            </p>
            <p className="text-center mt-3">
              <Link href="/forgot-password" className="text-xs font-bold text-ink hover:text-forest-700">Forgot password?</Link>
            </p>
          </>
        )}

      </div>
      </div>
    </div>
  );
}
