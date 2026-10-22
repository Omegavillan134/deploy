"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/ui/Icon";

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

  const pastDue = dueAt ? new Date() > new Date(dueAt) : false;
  const isHandedIn = status === "SUBMITTED" || status === "LATE";
  const isGraded = status === "GRADED";
  const canEdit = !isGraded && !isHandedIn;
  const canUnhand = isHandedIn && !pastDue && !isGraded;

  const callApi = async (action: "save" | "hand_in" | "unhand") => {
    setBusy(true);
    setError(null);
    setMessage(null);
    try {
      const res = await fetch("/api/submissions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ assignmentId, body, action }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Something went wrong.");
        setBusy(false);
        return null;
      }

      const sid = data.id as string | undefined;
      if (sid && files.length && (action === "save" || action === "hand_in")) {
        for (const f of files) {
          const fd = new FormData();
          fd.append("file", f);
          fd.append("submissionId", sid);
          const up = await fetch("/api/attachments", { method: "POST", body: fd });
          if (!up.ok) {
            const ud = await up.json().catch(() => ({}));
            setError(ud.error ?? "File upload failed.");
          }
        }
        setFiles([]);
      }

      if (action === "save") setMessage("Draft saved.");
      if (action === "hand_in") setMessage("Handed in. Your teacher has been notified.");
      if (action === "unhand") setMessage("Unhanded. You can edit and replace files until the due date.");

      setBusy(false);
      router.refresh();
      return data;
    } catch {
      setError("Network error. Try again.");
      setBusy(false);
      return null;
    }
  };

  const removeFile = async (id: string) => {
    setBusy(true);
    setError(null);
    const res = await fetch(`/api/attachments/${id}`, { method: "DELETE" });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Could not remove file.");
      return;
    }
    setAttached((prev) => prev.filter((f) => f.id !== id));
    router.refresh();
  };

  if (isGraded) {
    return (
      <div className="rounded-xl bg-mint-50 px-4 py-3 text-sm text-forest-800">
        <Icon name="lock" className="inline text-base align-text-bottom mr-1.5" />
        This submission is graded and locked. You cannot change it.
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
        <div className="rounded-xl border border-sky-100 bg-sky-50/60 px-4 py-3 text-sm text-sky-900">
          <p className="font-bold">
            {status === "LATE" ? "Handed in late" : "Handed in"}
          </p>
          <p className="mt-1 text-xs text-sky-800/80">
            {pastDue
              ? "The due date has passed. You can no longer unhand or change this work."
              : "You can still unhand to revise before the due date."}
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
      {status === "RETURNED" && (
        <div className="rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-800">
          <p className="font-bold">Returned for revision</p>
          <p className="mt-0.5 text-xs">Edit your work below, then hand it in again.</p>
        </div>
      )}
      {status === "DRAFT" && (
        <div className="rounded-xl bg-slate-50 px-4 py-2.5 text-xs text-ink-soft">
          Draft saved — not yet handed in. Your teacher cannot see this until you hand it in.
        </div>
      )}

      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        rows={6}
        placeholder="Write your answer or paste a link to your work (Drive, GitHub, etc.)…"
        className="input-field !bg-white resize-y"
        disabled={!canEdit || busy}
      />

      {attached.length > 0 && (
        <ul className="space-y-1.5">
          {attached.map((f) => (
            <li key={f.id} className="flex items-center gap-2 rounded-lg border border-mint-100 px-3 py-2 text-xs">
              <Icon name="upload_file" className="text-forest-700" />
              <a href={`/api/attachments/${f.id}`} className="flex-1 truncate font-semibold text-ink hover:underline">
                {f.fileName}
              </a>
              {canEdit && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => removeFile(f.id)}
                  className="text-red-600 font-bold hover:underline disabled:opacity-50"
                >
                  Remove
                </button>
              )}
            </li>
          ))}
        </ul>
      )}

      <div>
        <label className="text-xs font-bold text-ink block mb-1.5">Attach files (optional)</label>
        <input
          type="file"
          multiple
          disabled={!canEdit || busy}
          onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
          className="block w-full text-xs text-ink-soft file:mr-3 file:rounded-lg file:border-0 file:bg-mint-100 file:px-3 file:py-2 file:text-xs file:font-bold file:text-forest-800 disabled:opacity-50"
        />
        {files.length > 0 && (
          <p className="mt-1 text-[11px] text-ink-soft">{files.length} new file(s) will upload when you save or hand in.</p>
        )}
      </div>

      <div className="flex flex-wrap gap-2 pt-1">
        <button
          type="button"
          disabled={busy || (body.trim().length === 0 && attached.length === 0 && files.length === 0)}
          onClick={() => callApi("save")}
          className="btn-secondary btn-sm disabled:opacity-50"
        >
          {busy ? "Saving…" : "Save draft"}
        </button>
        <button
          type="button"
          disabled={busy || (body.trim().length === 0 && attached.length === 0 && files.length === 0 && !submissionId)}
          onClick={() => callApi("hand_in")}
          className="btn-primary btn-sm disabled:opacity-50"
        >
          {busy ? "Working…" : pastDue ? "Hand in (late)" : "Hand in"}
        </button>
      </div>
      <p className="text-[11px] text-ink-soft">
        Hand in is the final step — your teacher is notified only after you hand in.
        {dueAt && !pastDue && " You can unhand and revise anytime before the due date."}
      </p>
    </div>
  );
}