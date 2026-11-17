"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Icon from "@/components/ui/Icon";
import FormDialog from "@/components/ui/FormDialog";
import { studentNumberSchema } from "@/lib/registration-identity";
import progress from "./class/MembershipAction.module.css";

export default function StudentIdField({ value }: { value: string | null }) {
  const router = useRouter();
  const [saved, setSaved] = useState(value);
  const [stage, setStage] = useState<"entry" | "confirm" | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [remaining, setRemaining] = useState(3);
  const startedAt = useRef(0);
  useEffect(() => setSaved(value), [value]);
  useEffect(() => {
    if (stage !== "confirm") return;
    const tick = () =>
      setRemaining(Math.max(0, Math.ceil((3000 - (performance.now() - startedAt.current)) / 1000)));
    tick();
    const timer = window.setInterval(tick, 100);
    return () => window.clearInterval(timer);
  }, [stage]);
  const close = () => {
    if (!busy) {
      setStage(null);
      setError("");
    }
  };
  const review = (event: React.FormEvent) => {
    event.preventDefault();
    const result = studentNumberSchema.unwrap().min(1, "Student ID is required").safeParse(draft);
    if (!result.success) {
      setError(result.error.issues[0]?.message ?? "Enter a valid Student ID.");
      return;
    }
    setDraft(result.data);
    setError("");
    setRemaining(3);
    startedAt.current = performance.now();
    setStage("confirm");
  };
  const save = async () => {
    if (busy || remaining > 0 || performance.now() - startedAt.current < 3000) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/settings/profile", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ studentNumber: draft }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        setError(data.error ?? "Could not add your Student ID. Please try again.");
        return;
      }
      setSaved(draft);
      setStage(null);
      router.refresh();
    } catch {
      setError("Could not add your Student ID. Check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <div>
      <dt className="text-xs font-semibold text-ink-soft">Student ID</dt>
      <dd className="mt-1.5 flex min-w-0 items-center gap-2 text-sm font-medium text-ink">
        <span className="min-w-0 break-all">{saved || "Not added"}</span>
        {!saved?.trim() && (
          <button
            type="button"
            aria-label="Add Student ID"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-forest-800 hover:bg-mint-100 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest-700"
            onClick={() => {
              setDraft("");
              setError("");
              setStage("entry");
            }}
          >
            <Icon name="edit" className="text-lg" />
          </button>
        )}
        <FormDialog open={stage !== null} onClose={close} labelledBy="student-id-heading">
          <div className="modal-surface">
            <h2 id="student-id-heading" className="text-lg font-bold text-forest-900">
              {stage === "confirm" ? "Confirm Student ID" : "Add Student ID"}
            </h2>
            {error && (
              <p role="alert" className="text-sm text-red-700">
                {error}
              </p>
            )}
            {stage === "entry" ? (
              <form className="space-y-4" onSubmit={review}>
                <div className="space-y-1.5">
                  <label htmlFor="profile-student-id" className="text-sm font-semibold text-ink">
                    Student ID
                  </label>
                  <input
                    id="profile-student-id"
                    autoFocus
                    type="text"
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    maxLength={40}
                    required
                    className="input-field"
                  />
                </div>
                <div className="flex flex-wrap justify-end gap-2">
                  <button type="button" className="btn-outline btn-sm" onClick={close}>
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary btn-sm" disabled={!draft.trim()}>
                    Continue
                  </button>
                </div>
              </form>
            ) : (
              <>
                <p className="break-all rounded-lg border border-mint-100 bg-mint-50 p-3 text-base font-bold text-ink">
                  {draft}
                </p>
                <p className="text-sm text-ink">
                  Make sure this is correct. You cannot change your Student ID after confirming.
                </p>
                <div className="flex flex-wrap justify-end gap-2">
                  <button
                    type="button"
                    disabled={busy}
                    className="btn-outline btn-sm"
                    onClick={() => {
                      setError("");
                      setStage("entry");
                    }}
                  >
                    Back
                  </button>
                  <button
                    type="button"
                    disabled={busy || remaining > 0}
                    onClick={save}
                    className="btn-primary btn-sm relative overflow-hidden disabled:bg-gray-200 disabled:text-ink-soft"
                  >
                    <span>{busy ? "Adding…" : remaining > 0 ? `Confirm (${remaining}s)` : "Confirm"}</span>
                    {remaining > 0 && (
                      <span
                        aria-hidden="true"
                        className={`${progress.fill} pointer-events-none absolute inset-0 flex items-center justify-center text-white`}
                      >
                        Confirm ({remaining}s)
                      </span>
                    )}
                  </button>
                </div>
              </>
            )}
          </div>
        </FormDialog>
      </dd>
    </div>
  );
}
