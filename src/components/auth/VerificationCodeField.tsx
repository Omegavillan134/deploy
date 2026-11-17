"use client";
import { forwardRef, useId, type InputHTMLAttributes } from "react";
import styles from "./AuthLayout.module.css";

type Props = InputHTMLAttributes<HTMLInputElement> & { error?: string };
export default forwardRef<HTMLInputElement, Props>(function VerificationCodeField({ error, id, className = "", onChange, ...props }, ref) {
  const generatedId = useId();
  const fieldId = id ?? generatedId;
  return <div>
    <label htmlFor={fieldId} className="mb-2 block text-sm font-bold text-ink">Verification code</label>
    <input {...props} id={fieldId} ref={ref} type="text" inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" placeholder="000000"
      aria-invalid={!!error} aria-describedby={error ? `${fieldId}-error` : undefined}
      className={`input-field ${styles.codeInput} ${className}`}
      onChange={event => { event.target.value = event.target.value.replace(/\D/g, "").slice(0, 6); onChange?.(event); }} />
    {error && <p id={`${fieldId}-error`} role="alert" className="mt-2 text-sm text-red-700">{error}</p>}
  </div>;
});
