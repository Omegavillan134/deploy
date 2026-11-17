"use client";
import type { ReactNode } from "react";
import styles from "./AuthLayout.module.css";

export default function AuthSubmitButton({ busy, loadingText, children, disabled = false }: { busy: boolean; loadingText: string; children: ReactNode; disabled?: boolean }) {
  return <button type="submit" disabled={busy || disabled} aria-busy={busy} className="btn-primary w-full !rounded-xl">
    {busy && <span className={styles.spinner} aria-hidden="true" />}
    <span aria-live="polite">{busy ? loadingText : children}</span>
  </button>;
}
