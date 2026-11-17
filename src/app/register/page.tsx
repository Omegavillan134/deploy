"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition, useRef } from "react";
import { Controller, useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import Icon from "@/components/ui/Icon";
import Image from "next/image";
import VerificationCodeField from "@/components/auth/VerificationCodeField";
import useVerificationCountdown from "@/components/auth/useVerificationCountdown";
import { clearVerification } from "@/lib/verification-state";
import HumanCheck, { useHumanCheck } from "@/components/auth/HumanCheck";
import AuthSubmitButton from "@/components/auth/AuthSubmitButton";
import AuthToolbar from "@/components/auth/AuthToolbar";
import styles from "@/components/auth/AuthLayout.module.css";
import SelectField from "@/components/ui/SelectField";
import { TERMS_VERSION, PRIVACY_VERSION } from "@/lib/legal";
import { requireStudentNumber, studentNumberSchema } from "@/lib/registration-identity";

const schema = z.object({
  acceptTerms: z.boolean().refine(value => value, "Agree to the Terms of Service and acknowledge the Privacy Policy to create an account."),
  firstName: z.string().min(1, "Required"),
  lastName: z.string().min(1, "Required"),
  email: z
    .string()
    .email("Enter a valid email")
    .refine((e) => e.toLowerCase().endsWith("@cvsu.edu.ph"), "Use your @cvsu.edu.ph email"),
  password: z
    .string()
    .min(10, "At least 10 characters")
    .refine(
      (p) => /[a-z]/.test(p) && /[A-Z]/.test(p) && /\d/.test(p),
      "Need uppercase, lowercase, and a number"
    ),
  role: z.enum(["STUDENT", "TEACHER"]),
  studentNumber: studentNumberSchema,
}).superRefine(requireStudentNumber);

const codeSchema = z.object({ code: z.string().length(6, "Enter the 6-digit code") });

type Details = z.infer<typeof schema>;

export default function RegisterPage() {
  const router = useRouter();
  const human = useHumanCheck();
  const [step, setStep] = useState<"details" | "code">("details");
  const [pendingEmail, setPendingEmail] = useState("");
  const [serverError, setServerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [transitionPending, startTransition] = useTransition();
  const busy = submitting || transitionPending;
  const [showPassword, setShowPassword] = useState(false);
  const [awaiting, setAwaiting] = useState(false);
  const { resendIn, startCountdown } = useVerificationCountdown();
  const pendingDetails = useRef<{ key: string; expiresAt: number } | null>(null);

  const {
    register,
    control,
    handleSubmit,
    getValues,
    watch,
    formState: { errors },
  } = useForm<Details>({
    resolver: zodResolver(schema),
    defaultValues: {
      firstName: "",
      lastName: "",
      email: "",
      password: "",
      role: "STUDENT",
      studentNumber: "",
      acceptTerms: false,
    },
  });

  const codeForm = useForm({
    resolver: zodResolver(codeSchema),
    defaultValues: { code: "" },
  });

  const pw = watch("password") ?? "";
  let pwScore = 0;
  if (pw.length >= 10) pwScore++;
  if (pw.length >= 14) pwScore++;
  if (/[a-z]/.test(pw) && /[A-Z]/.test(pw) && /\d/.test(pw)) pwScore++;
  if (/[^A-Za-z0-9]/.test(pw)) pwScore++;
  const pwWidth = ["w-0", "w-1/5", "w-2/5", "w-3/5", "w-4/5", "w-full"][pwScore] ?? "w-0";
  const pwBarCls =
    ["bg-mint-200", "bg-red-500", "bg-red-400", "bg-amber-400", "bg-lime-500", "bg-forest-700"][
      pwScore
    ] ?? "bg-mint-200";
  const pwLabel = ["", "Very weak", "Weak", "Fair", "Good", "Strong"][pwScore] ?? "";

  const onDetails = handleSubmit(async (values) => {
    if (busy) return;
    const valuesKey = JSON.stringify({ ...values, email: values.email.trim().toLowerCase() });
    if (pendingDetails.current?.key === valuesKey && pendingDetails.current.expiresAt > Date.now()) {
      setPendingEmail(values.email);
      startCountdown("REGISTER", values.email, new Date(pendingDetails.current.expiresAt).toISOString());
      startTransition(() => setStep("code"));
      return;
    }
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...values, termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, humanToken: human.token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not send verification code.");
      if (!data.reused || pendingEmail.toLowerCase() !== values.email.toLowerCase()) codeForm.reset({ code: "" });
      setPendingEmail(values.email);
      startTransition(() => setStep("code"));
      const until = startCountdown("REGISTER", values.email, data.expiresAt);
      pendingDetails.current = { key: valuesKey, expiresAt: until };
    } catch (e) {
      setServerError(e instanceof Error ? e.message : "Something went wrong.");
    } finally {
      human.reset();
      setSubmitting(false);
    }
  });

  const onVerify = codeForm.handleSubmit(async (values) => {
    if (busy) return;
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/auth/register/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: pendingEmail, code: values.code, acceptTerms: getValues("acceptTerms"), termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, humanToken: human.token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Verification failed.");
      clearVerification("REGISTER", pendingEmail); pendingDetails.current = null;
      if (data.awaitingApproval) {
        startTransition(() => setAwaiting(true));
        return;
      }
      startTransition(() => { router.push("/dashboard"); router.refresh(); });
    } catch (e) {
      setServerError(e instanceof Error ? e.message : "Verification failed.");
    } finally {
      human.reset();
      setSubmitting(false);
    }
  });

  const resend = async () => {
    if (resendIn > 0 || busy) return;
    setSubmitting(true);
    setServerError(null);
    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...getValues(), termsVersion: TERMS_VERSION, privacyVersion: PRIVACY_VERSION, resend: true, humanToken: human.token }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Could not resend code.");
      const until = startCountdown("REGISTER", pendingEmail, data.expiresAt);
      const current = getValues();
      pendingDetails.current = { key: JSON.stringify({ ...current, email: current.email.trim().toLowerCase() }), expiresAt: until };
      codeForm.reset({ code: "" });
    } catch (e) {
      setServerError(e instanceof Error ? e.message : "Could not resend code.");
    } finally {
      human.reset();
      setSubmitting(false);
    }
  };

  if (awaiting) {
    return (
      <main className={`${styles.page} hero-wash`}>
        <div className={styles.frame}><AuthToolbar /><div className={`card ${styles.card}`}><div className={`${styles.content} text-center`}>
          <Icon name="hourglass_top" className=" text-4xl text-forest-700" />
          <h1 className="mt-4 text-2xl font-extrabold text-forest-900">Awaiting approval</h1>
          <p className="mt-2 text-sm text-ink-soft leading-relaxed">
            Your teacher account was verified. An administrator must approve it before you can sign
            in. You will be notified once approved.
          </p>
          <Link href="/login" className="btn-primary mt-6 inline-flex !rounded-xl">
            Back to login
          </Link>
        </div></div></div>
      </main>
    );
  }

  return (
    <main className={`${styles.page} hero-wash`}>
      <div className={`${styles.frame} ${styles.registerFrame}`}>
        <AuthToolbar />
        <div className={`card ${styles.card}`}>
        <div className={styles.content}>
          <div className={styles.brand}>
            <Image src="/logo.png" alt="" width={44} height={44} className={styles.brandMark} priority />
            <span className="leading-tight">
              <span className="block text-lg font-extrabold tracking-tight text-forest-900">
                CVSU LMS
              </span>
            </span>
          </div>

          <h1 className="text-2xl font-extrabold tracking-tight text-forest-900">
            {step === "details" ? "Create your CVSU LMS account" : "Verify your school email"}
          </h1>


          <div className="mt-5 mb-5 flex items-center gap-2">
            <span
              className={`h-1.5 flex-1 rounded-full ${step === "details" ? "bg-forest-700" : "bg-mint-100"}`}
            />
            <span
              className={`h-1.5 flex-1 rounded-full ${step === "code" ? "bg-forest-700" : "bg-mint-100"}`}
            />
          </div>

          {serverError && (
            <p
              role="alert"
              className="mb-5 rounded-xl border border-red-100 bg-red-50 px-4 py-3 text-xs font-semibold text-red-700"
            >
              {serverError}
            </p>
          )}

          {step === "details" ? (
            <form onSubmit={onDetails} className="space-y-5" noValidate>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-2 block text-xs font-bold tracking-wide text-ink" htmlFor="firstName">
                    First name
                  </label>
                  <input
                    id="firstName"
                    className="input-field !bg-white"
                    autoComplete="given-name"
                    {...register("firstName")}
                  />
                  {errors.firstName && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.firstName.message)}</p>
                  )}
                </div>
                <div>
                  <label className="mb-2 block text-xs font-bold tracking-wide text-ink" htmlFor="lastName">
                    Last name
                  </label>
                  <input
                    id="lastName"
                    className="input-field !bg-white"
                    autoComplete="family-name"
                    {...register("lastName")}
                  />
                  {errors.lastName && (
                    <p className="mt-1 text-xs text-red-600">{String(errors.lastName.message)}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold tracking-wide text-ink" htmlFor="email">
                  Email
                </label>
                <input
                  id="email"
                  type="email"
                  className="input-field !bg-white"
                  placeholder="you@cvsu.edu.ph"
                  autoComplete="email"
                  {...register("email")}
                />
                {errors.email && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.email.message)}</p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold tracking-wide text-ink" htmlFor="password">
                  Password
                </label>
                <div className={styles.passwordField}>
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  className="input-field !bg-white"
                  autoComplete="new-password"
                  {...register("password")}
                />
                <button type="button" className={styles.passwordToggle} aria-label={showPassword ? "Hide password" : "Show password"} aria-controls="password" aria-pressed={showPassword} onClick={() => setShowPassword(value => !value)}><Icon name={showPassword ? "visibility_off" : "visibility"} /></button>
                </div>
                {pw.length > 0 && (
                  <div className="mt-2">
                    <div className="h-1.5 w-full overflow-hidden rounded-full bg-mint-100">
                      <div className={`h-full rounded-full transition-all ${pwWidth} ${pwBarCls}`} />
                    </div>
                    <p className="mt-1 text-[11px] text-ink-soft">{pwLabel}</p>
                  </div>
                )}
                {errors.password && (
                  <p className="mt-1 text-xs text-red-600">{String(errors.password.message)}</p>
                )}
              </div>

              <div>
                <label className="mb-2 block text-xs font-bold tracking-wide text-ink" htmlFor="role">
                  I am a
                </label>
                <Controller name="role" control={control} render={({ field }) => (
                  <SelectField id="role" name={field.name} label="I am a" value={field.value}
                    onChange={field.onChange} onBlur={field.onBlur}
                    options={[{ value: "STUDENT", label: "Student" }, { value: "TEACHER", label: "Teacher" }]} />
                )} />
              </div>

              <div className="pt-2">
                {watch("role") === "STUDENT" && <div className="mb-5">
                  <label className="mb-2 block text-xs font-bold tracking-wide text-ink" htmlFor="studentNumber">Student ID</label>
                  <input id="studentNumber" type="text" autoComplete="off" required maxLength={40} aria-required="true" aria-invalid={!!errors.studentNumber} aria-describedby={errors.studentNumber ? "studentNumber-error" : undefined} className="input-field !bg-white" {...register("studentNumber")} />
                  {errors.studentNumber && <p id="studentNumber-error" className="mt-1 text-xs text-red-600">{String(errors.studentNumber.message)}</p>}
                </div>}
                <div className={`${styles.agreement} mb-4`}>
                  <div className="flex items-start gap-3">
                    <input id="acceptTerms" type="checkbox" required aria-required="true" aria-invalid={!!errors.acceptTerms} aria-describedby={errors.acceptTerms ? "acceptTerms-error" : undefined} className="mt-1 h-5 w-5 shrink-0 accent-forest-800" {...register("acceptTerms")} />
                    <label htmlFor="acceptTerms" className="text-sm leading-relaxed text-ink">I agree to the <Link href="/terms" target="_blank" rel="noopener noreferrer">Terms of Service</Link> and acknowledge the <Link href="/privacy" target="_blank" rel="noopener noreferrer">Privacy Policy</Link>.</label>
                  </div>
                  {errors.acceptTerms && <p id="acceptTerms-error" role="alert" className="mt-1 text-sm text-red-700">{String(errors.acceptTerms.message)}</p>}
                </div>
                <HumanCheck key={`${step}-${human.version}`} action="register" onToken={human.setToken} />
                <AuthSubmitButton disabled={!human.ready || !watch("acceptTerms")} busy={busy} loadingText="Sending code…">Send verification code</AuthSubmitButton>
              </div>
            </form>
          ) : (
            <form onSubmit={onVerify} className="space-y-5" noValidate>
              <p className="text-sm leading-relaxed text-ink-soft">
                We sent a <b className="text-ink">6-digit code</b> to{" "}
                <b className="text-ink">{pendingEmail}</b>. Enter it below to activate your account.
              </p>
              <VerificationCodeField {...codeForm.register("code")} disabled={busy} autoFocus error={codeForm.formState.errors.code?.message} />
              <HumanCheck key={`${step}-${human.version}`} action="register" onToken={human.setToken} />
              <AuthSubmitButton disabled={!human.ready} busy={busy} loadingText="Verifying…">Verify &amp; create account</AuthSubmitButton>
              <div className="flex items-center justify-between text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setStep("details");
                    setServerError(null);
                  }}
                  className="font-bold text-forest-700 hover:underline"
                >
                  ← Edit details
                </button>
                <button
                  type="button"
                  onClick={resend}
                  disabled={busy || resendIn > 0 || !human.ready}
                  className="font-bold text-forest-700 hover:underline disabled:opacity-50"
                >
                  {resendIn > 0 ? `Resend in ${resendIn}s` : "Resend code"}
                </button>
              </div>
            </form>
          )}

          <p className="mt-5 text-center text-sm text-ink-soft">
            Already have an account?{" "}
            <Link href="/login" className="font-semibold text-forest-700 hover:underline">
              Log in
            </Link>
          </p>
        </div>
        </div>
      </div>
    </main>
  );
}
