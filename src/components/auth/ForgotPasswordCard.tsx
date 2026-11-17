"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import Icon from "@/components/ui/Icon";
import Image from "next/image";
import useVerificationCountdown from "./useVerificationCountdown";
import { clearVerification, readVerificationDeadline } from "@/lib/verification-state";
import HumanCheck, { useHumanCheck } from "@/components/auth/HumanCheck";
import AuthSubmitButton from "@/components/auth/AuthSubmitButton";
import AuthToolbar from "./AuthToolbar";
import VerificationCodeField from "./VerificationCodeField";
import styles from "./AuthLayout.module.css";

const emailSchema = z.object({
  email: z.string().email("Enter a valid email address"),
});

const resetSchema = z
  .object({
    code: z.string().length(6, "Enter the 6-digit code"),
    password: z
      .string()
      .min(8, "At least 8 characters")
      .regex(/[A-Z]/, "Include an uppercase letter")
      .regex(/[a-z]/, "Include a lowercase letter")
      .regex(/[0-9]/, "Include a number"),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, {
    message: "Passwords do not match",
    path: ["confirm"],
  });

export default function ForgotPasswordCard() {
  const router = useRouter();
  const human = useHumanCheck();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [transitionPending, startTransition] = useTransition();
  const busy = submitting || transitionPending;
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const { resendIn, startCountdown } = useVerificationCountdown();

  const emailForm = useForm({
    resolver: zodResolver(emailSchema),
    defaultValues: { email: "" },
  });
  const resetForm = useForm({
    resolver: zodResolver(resetSchema),
    defaultValues: { code: "", password: "", confirm: "" },
  });

  const run = async (fn: () => Promise<void>) => {
    if (busy) return;
    setSubmitting(true);
    setError(null);
    setInfo(null);
    try {
      await fn();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      human.reset();
      setSubmitting(false);
    }
  };

  const onRequest = emailForm.handleSubmit((v) =>
    run(async () => {
      const active = readVerificationDeadline("RESET_PASSWORD", v.email);
      if (active) {
        setEmail(v.email); startCountdown("RESET_PASSWORD", v.email, new Date(active).toISOString());
        startTransition(() => setStep("code")); return;
      }
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: v.email, humanToken: human.token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Request failed.");
      setEmail(v.email);
      startTransition(() => setStep("code"));
      setInfo(data.message ?? "Check your email for a 6-digit code.");
      startCountdown("RESET_PASSWORD", v.email);
    })
  );

  const onReset = resetForm.handleSubmit((v) =>
    run(async () => {
      const res = await fetch("/api/auth/reset", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, code: v.code, password: v.password, humanToken: human.token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Reset failed.");
      clearVerification("RESET_PASSWORD", email);
      setInfo(data.message ?? "Password updated. Redirecting to login…");
      startTransition(() => { router.push("/login"); router.refresh(); });
    })
  );

  const resend = () =>
    run(async () => {
      if (resendIn > 0) return;
      const res = await fetch("/api/auth/forgot", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, resend: true, humanToken: human.token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not resend.");
      setInfo("A new code has been sent.");
      startCountdown("RESET_PASSWORD", email, new Date(Date.now() + 600000).toISOString());
    });

  return (
    <div className={styles.frame}>
      <AuthToolbar />
      <div className={`card ${styles.card}`}><div className={styles.content}>
        <div className={styles.brand}><Image src="/logo.png" alt="" width={44} height={44} className={styles.brandMark} priority /><span className="text-lg font-extrabold text-forest-900">CVSU LMS</span></div>
        <h1 className="text-2xl font-extrabold tracking-tight text-forest-900">
          {step === "email" ? "Reset your password" : "Set your new password"}
        </h1>
        {step !== "email" && <p className="mt-1.5 text-sm text-ink-soft">We sent a code to {email}. Enter it below with your new password.</p>}

        {error && (
          <div role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            {error}
          </div>
        )}
        {info && (
          <div role="status" className="mt-4 rounded-xl border border-mint-200 bg-mint-50 px-4 py-3 text-sm text-forest-800">
            {info}
          </div>
        )}

        {step === "email" && (
          <form onSubmit={onRequest} className="mt-6 space-y-4" noValidate>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink" htmlFor="fp-email">
                Email
              </label>
              <input
                id="fp-email"
                type="email"
                autoComplete="email"
                className="input-field"
                placeholder="you@cvsu.edu.ph"
                {...emailForm.register("email")}
              />
              {emailForm.formState.errors.email && (
                <p className="mt-1 text-xs text-red-600">{emailForm.formState.errors.email.message}</p>
              )}
            </div>
            <HumanCheck key={`${step}-${human.version}`} action="password-reset" onToken={human.setToken} />
            <AuthSubmitButton disabled={!human.ready} busy={busy} loadingText="Sending…">Send reset code</AuthSubmitButton>
          </form>
        )}

        {step === "code" && (
          <form onSubmit={onReset} className="mt-6 space-y-4" noValidate>
            <VerificationCodeField id="fp-code" {...resetForm.register("code")} error={resetForm.formState.errors.code?.message} disabled={busy} autoFocus />
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink" htmlFor="fp-pass">
                New password
              </label>
              <div className={styles.passwordField}>
              <input
                id="fp-pass"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                className="input-field"
                {...resetForm.register("password")}
              />
              <button type="button" className={styles.passwordToggle} aria-label={showPassword ? "Hide new password" : "Show new password"} aria-controls="fp-pass" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}><Icon name={showPassword ? "visibility_off" : "visibility"} /></button>
              </div>
              {resetForm.formState.errors.password && (
                <p className="mt-1 text-xs text-red-600">{resetForm.formState.errors.password.message}</p>
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-bold text-ink" htmlFor="fp-confirm">
                Confirm password
              </label>
              <div className={styles.passwordField}>
              <input
                id="fp-confirm"
                type={showConfirm ? "text" : "password"}
                autoComplete="new-password"
                className="input-field"
                {...resetForm.register("confirm")}
              />
              <button type="button" className={styles.passwordToggle} aria-label={showConfirm ? "Hide confirmation password" : "Show confirmation password"} aria-controls="fp-confirm" aria-pressed={showConfirm} onClick={() => setShowConfirm(value => !value)}><Icon name={showConfirm ? "visibility_off" : "visibility"} /></button>
              </div>
              {resetForm.formState.errors.confirm && (
                <p className="mt-1 text-xs text-red-600">{resetForm.formState.errors.confirm.message}</p>
              )}
            </div>
            <HumanCheck key={`${step}-${human.version}`} action="password-reset" onToken={human.setToken} />
            <AuthSubmitButton disabled={!human.ready} busy={busy} loadingText="Updating…">Update password</AuthSubmitButton>
            <p className="text-center text-xs text-ink-soft">
              Didn&apos;t get a code?{" "}
              <button
                type="button"
                disabled={resendIn > 0 || busy || !human.ready}
                onClick={resend}
                className="font-bold text-forest-700 hover:underline disabled:opacity-50"
              >
                {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
              </button>
            </p>
          </form>
        )}

        <p className="mt-6 text-center text-xs text-ink-soft">
          Remember your password?{" "}
          <Link href="/login" className="font-bold text-forest-700 hover:underline">
            Sign in
          </Link>
        </p>

      </div></div>
    </div>
  );
}
