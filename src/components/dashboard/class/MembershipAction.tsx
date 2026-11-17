"use client";

import { useEffect, useId, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import FormDialog from "@/components/ui/FormDialog";
import styles from "./MembershipAction.module.css";

export default function MembershipAction({ classId, student }: { classId: string; student?: { id: string; name: string }; }) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [elapsed, setElapsed] = useState(0);
  const startedAt = useRef(0);
  const wait = 3000;
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => {
      const duration = Math.min(wait, performance.now() - startedAt.current);
      setElapsed(duration);
      if (duration >= wait) window.clearInterval(timer);
    }, 1000);
    return () => window.clearInterval(timer);
  }, [open]);
  const router = useRouter();
  const id = useId();
  const label = student ? "Remove student" : "Leave class";
  const waiting = elapsed < wait;
  const buttonLabel = busy ? "Updating…" : waiting ? `${label} (${Math.ceil((wait - elapsed) / 1000)}s)` : label;
  async function confirm() {
    if (busy || performance.now() - startedAt.current < wait) return;
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/classes/${classId}/members`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify(student ? { action: "remove", userId: student.id } : { action: "leave" }) });
      if (!res.ok) { setError("Could not update class membership. Please try again."); return; }
      setOpen(false);
      if (!student) router.push("/dashboard/classes");
      router.refresh();
    } catch { setError("Could not update class membership. Check your connection and try again."); }
    finally { setBusy(false); }
  }
  return <>
    <button type="button" className="btn-danger-outline btn-sm shrink-0 whitespace-nowrap !px-3 !text-xs sm:!px-5 sm:!text-sm" aria-label={student ? `Remove ${student.name}` : label} onClick={() => { setError(""); setElapsed(0); startedAt.current = performance.now(); setOpen(true); }}>{student ? "Remove" : label}</button>
    <FormDialog open={open} onClose={() => { if (!busy) setOpen(false); }} labelledBy={id}>
      <div className="modal-surface">
        <h2 id={id} className="text-lg font-bold text-forest-900">{label}?</h2>
        <p className="text-sm text-ink">{student ? `${student.name} will lose access to this class.` : "You will lose access to this class. You can join again using its class code."} Existing submissions and grades will be kept.</p>
        
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex flex-wrap justify-end gap-2">
          <span role="progressbar" aria-label="Confirmation waiting period" aria-valuemin={0} aria-valuemax={wait / 1000} aria-valuenow={Math.floor(elapsed / 1000)} className="sr-only" />
          <button type="button" className="btn-outline btn-sm" disabled={busy} onClick={() => setOpen(false)}>Cancel</button>
          <button type="button" aria-label={buttonLabel}
            className={`relative inline-flex min-h-10 items-center justify-center overflow-hidden rounded-full border px-5 py-2 text-sm font-semibold focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 disabled:cursor-not-allowed ${waiting ? "border-mint-200 bg-gray-100 text-ink" : "border-red-600 bg-red-600 text-white enabled:hover:bg-red-700"}`}
            disabled={busy || waiting} onClick={confirm}>
            <span>{buttonLabel}</span>
            {waiting && <span aria-hidden="true" className={`${styles.fill} pointer-events-none absolute inset-0 flex items-center justify-center text-white`}
              style={{ animationDuration: `${wait}ms` }}>{buttonLabel}</span>}
          </button>
        </div>
      </div>
    </FormDialog>
  </>;
}
