"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import FileDropZone from "@/components/ui/FileDropZone";
import { isSubmissionClosed, SUBMISSION_CLOSED_MESSAGE } from "@/lib/submission-deadline";

type ExistingFile = { id: string; fileName: string };

export default function SubmissionForm({
  assignmentId,
  existingBody = "",
  existingFiles = [],
  submissionId = null,
  status = null,
  dueAt = null,
}: {
  assignmentId: string;
  existingBody?: string;
  existingFiles?: ExistingFile[];
  submissionId?: string | null;
   
  status?: string | null;
  dueAt?: string | null;
}) {
  const router = useRouter();
  const [body, setBody] = useState(existingBody);
  const [files, setFiles] = useState<File[]>([]);
  const [attached, setAttached] = useState<ExistingFile[]>(existingFiles);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);

   
  useEffect(() => {
    setAttached(existingFiles);
  }, [existingFiles]);

  useEffect(() => {
    setBody(existingBody);
  }, [existingBody]);

  const [pastDue, setPastDue] = useState(() => isSubmissionClosed(dueAt));
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const update = () => {
      setPastDue(isSubmissionClosed(dueAt));
      const remaining = dueAt ? new Date(dueAt).getTime() - Date.now() : 0;
      if (remaining > 0) timer = setTimeout(update, Math.min(remaining + 1, 2147483647));
    };
    update();
    return () => clearTimeout(timer);
  }, [dueAt]);
  const isHandedIn = status === "SUBMITTED" || status === "LATE";
  const isGraded = status === "GRADED";
  const canEdit = !pastDue && !isGraded && !isHandedIn;
  const canUnhand = isHandedIn && !pastDue && !isGraded;

  const callApi = async (action: "save" | "hand_in" | "unhand") => {
    if (isSubmissionClosed(dueAt)) { setPastDue(true); setError(SUBMISSION_CLOSED_MESSAGE); return; }
    if (busy || (action !== "unhand" && (!canEdit || (!body.trim() && !attached.length && !files.length)))) return;
    setBusy(true); setError(null); setMessage(null);
    const request = async (step: "save" | "hand_in" | "unhand", prepareFiles = false) => {
      const response = await fetch("/api/submissions", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, body, action: step, prepareFiles }),
      });
      const result = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(result.error === SUBMISSION_CLOSED_MESSAGE ? SUBMISSION_CLOSED_MESSAGE : "Could not update your submission. Please try again.");
      return result;
    };
    try {
      let result;
      if (action !== "unhand" && files.length) {
        result = await request("save", true);
        const sid = result.id || submissionId;
        if (!sid) throw new Error("Could not prepare your files. Please try again.");
        for (const file of files) {
          const data = new FormData(); data.append("file", file); data.append("submissionId", sid);
          const response = await fetch("/api/attachments", { method: "POST", body: data });
          const uploaded = await response.json().catch(() => ({}));
          if (!response.ok || !uploaded.id || !uploaded.fileName) throw new Error("A file could not be uploaded. Your work has not been handed in. Please retry the remaining files.");
          setAttached(current => [...current, { id: uploaded.id, fileName: uploaded.fileName }]);
          setFiles(current => current.filter(pending => pending !== file));
        }
        if (action === "hand_in") result = await request("hand_in");
      } else result = await request(action);
      setMessage(action === "save" ? "Draft saved." : action === "hand_in" ? "Handed in. Your teacher has been notified." : "Unhanded. You can edit and replace files until the due date.");
      router.refresh();
      return result;
    } catch (err) {
      setError(err instanceof Error && (/^(Could not|A file could not)/.test(err.message) || err.message === SUBMISSION_CLOSED_MESSAGE) ? err.message : "Could not update your work. Check your connection and try again.");
      return null;
    } finally { setBusy(false); }
  };

  const removeFile = async (id: string) => {
    if (!canEdit) {
      setError(pastDue ? SUBMISSION_CLOSED_MESSAGE : "Unhand your work first before removing files.");
      return;
    }
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch(`/api/attachments/${id}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Could not remove file.");
        setBusy(false);
        return;
      }
      setAttached((prev) => prev.filter((f) => f.id !== id));
      setMessage("File removed.");
      setBusy(false);
      router.refresh();
    } catch {
      setError("Could not remove file.");
      setBusy(false);
    }
  };

  const fileList = (showRemove: boolean) =>
    attached.length > 0 ? (
      <div className="space-y-2">
        <p className="text-xs font-bold text-ink">Attached files</p>
        <ul className="space-y-1.5">
          {attached.map((f) => (
            <li
              key={f.id}
              className="flex items-center gap-2 rounded-lg border border-mint-100 bg-white px-3 py-2 text-xs"
            >
              <Icon name="upload_file" className="text-forest-700 shrink-0" />
              <a
                href={`/api/attachments/${f.id}`}
                className="flex-1 truncate font-semibold text-ink hover:underline"
              >
                {f.fileName}
              </a>
              {showRemove && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeFile(f.id)}
                  className="shrink-0 rounded-md px-2 py-1 text-[11px] font-bold text-red-700 hover:bg-red-50 disabled:opacity-50"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      </div>
    ) : null;

   
  if (isGraded) {
    return (
      <div className="space-y-3">
        {fileList(false)}
        <div className="rounded-xl bg-mint-50 px-4 py-3 text-sm text-forest-800">
          <Icon name="lock" className="inline text-base align-text-bottom mr-1.5" />
          This submission is graded and locked. You cannot change it.
        </div>
      </div>
    );
  }

   
  if (isHandedIn) {
    return (
      <div className="space-y-4">
        {error && (
          <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 rounded-lg px-3 py-2">
            {error}
          </p>
        )}
        {message && (
          <div className="flex items-center gap-3 rounded-xl bg-mint-50 px-4 py-3">
            <Icon name="check_circle" className="text-forest-700" />
            <p className="text-sm font-semibold text-forest-800">{message}</p>
          </div>
        )}
        {fileList(false)}
        <div className="rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-3 text-sm text-sky-900">
          <p className="font-bold">{status === "LATE" ? "Handed in late" : "Handed in"}</p>
          <p className="mt-1 text-xs text-sky-800/80">
            {pastDue
              ? "The due date has passed. You can no longer unhand or change files."
              : "To remove or replace files, unhand first, then edit, then hand in again."}
          </p>
        </div>
        {canUnhand && (
          <button
            type="button"
            disabled={busy}
            onClick={() => callApi("unhand")}
            className="btn-secondary btn-sm disabled:opacity-50"
          >
            {busy ? "Working…" : "Unhand & revise"}
          </button>
        )}
      </div>
    );
  }

   
  return (
    <div className="space-y-3">
      {error && (
        <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 rounded-lg px-3 py-2">
          {error}
        </p>
      )}
      {message && (
        <div className="flex items-center gap-3 rounded-xl bg-mint-50 px-4 py-3">
          <Icon name="check_circle" className="text-forest-700" />
          <p className="text-sm font-semibold text-forest-800">{message}</p>
        </div>
      )}
      {pastDue && <p role="status" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-700">{SUBMISSION_CLOSED_MESSAGE}</p>}
      {status === "RETURNED" && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p className="font-bold">Returned for revision</p>
          <p className="mt-0.5 text-xs">Edit your work below, remove or add files, then hand it in again.</p>
        </div>
      )}
      {status === "DRAFT" && (
        <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-ink-soft">
          Draft saved. Not yet handed in. Your teacher cannot see this until you hand it in.
        </div>
      )}

      <FileDropZone files={files} onChange={setFiles} disabled={!canEdit || busy}>
        <textarea aria-label="Your answer" value={body} onChange={event => setBody(event.target.value)} rows={6}
          placeholder="Write your answer or paste a link to your work (Drive, GitHub, etc.)…" className="input-field !bg-white resize-y" disabled={!canEdit || busy} />
      </FileDropZone>
      {fileList(canEdit)}

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          disabled={
            busy || !canEdit ||
            (body.trim().length === 0 && attached.length === 0 && files.length === 0)
          }
          onClick={() => callApi("save")}
          className="btn-secondary btn-sm disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save draft"}
        </button>
        <button
          type="button"
          disabled={
            busy || !canEdit ||
            (body.trim().length === 0 &&
              attached.length === 0 &&
              files.length === 0)
          }
          onClick={() => callApi("hand_in")}
          className="btn-primary btn-sm disabled:opacity-50"
        >
          {busy ? "Working…" : pastDue ? "Submissions closed" : "Hand in"}
        </button>
      </div>
    </div>
  );
}
