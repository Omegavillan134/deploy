"use client";
import { useCallback, useEffect, useState } from "react";
import { beginVerification, verificationRemaining, type VerificationPurpose } from "@/lib/verification-state";

export default function useVerificationCountdown() {
  const [deadline, setDeadline] = useState(0);
  const [resendIn, setResendIn] = useState(0);
  const startCountdown = useCallback((purpose: VerificationPurpose, email: string, expiry?: string) => {
    const until = beginVerification(purpose, email, expiry);
    setDeadline(until); setResendIn(verificationRemaining(until));
    return until;
  }, []);
  useEffect(() => {
    if (!deadline) return;
    const update = () => setResendIn(verificationRemaining(deadline));
    update();
    const timer = setInterval(update, 1000);
    window.addEventListener("focus", update);
    return () => { clearInterval(timer); window.removeEventListener("focus", update); };
  }, [deadline]);
  return { resendIn, startCountdown };
}
