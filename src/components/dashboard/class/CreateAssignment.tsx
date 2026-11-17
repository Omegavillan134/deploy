"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";
import DialogPages from "@/components/ui/DialogPages";
import DatePicker from "@/components/ui/DatePicker";
import TimePicker from "@/components/ui/TimePicker";
import FileDropZone from "@/components/ui/FileDropZone";
import PointsInput from "@/components/ui/PointsInput";
import { isFutureSchoolDateTime, minimumSchoolTime, schoolDateKey, schoolDateTime } from "@/lib/calendar-date";

export default function CreateAssignment({ classId, compact = false }: { classId: string; compact?: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [dueDate, setDueDate] = useState("");
  const [dueTime, setDueTime] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [open]);
  const pastDeadline = !!dueDate && !isFutureSchoolDateTime(dueDate, dueTime || "23:59", new Date(now));

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [open]);

  const uploadFiles = async (assignmentId: string, list: File[]) => {
    for (const f of list) {
      const fd = new FormData();
      fd.append("file", f);
      fd.append("assignmentId", assignmentId);
      await fetch("/api/attachments", { method: "POST", body: fd }).catch(() => {});
    }
  };

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const dateVal = String(fd.get("dueDate") || "");
    const timeVal = String(fd.get("dueTime") || "");
    let due: string | null = null;
    if (dateVal) {
      const d = schoolDateTime(dateVal, timeVal || "23:59");
      if (!d || d.getTime() <= Date.now()) { setBusy(false); setError("Choose a future due date and time in Philippine time."); return; }
      due = d.toISOString();
    }
    const res = await fetch(`/api/classes/${classId}/assignments`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        title: fd.get("title"),
        instructions: fd.get("instructions"),
        points: Number(fd.get("points") || 100),
        dueAt: due,
      }),
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      setBusy(false);
      setError(data.error ?? "Failed to create.");
      return;
    }
    const list = files;
    setFiles([]);
    (e.target as HTMLFormElement).reset();
    setOpen(false);
    if (list.length) await uploadFiles(data.id, list);
    setBusy(false);
    router.refresh();
  };

  return (
    <>
      <button
        type="button"
        onClick={() => { setDueDate(""); setDueTime(""); setFiles([]); setError(null); setOpen(true); }}
        className={`btn-primary btn-sm justify-center ${compact ? "whitespace-nowrap !px-3 !py-2 !text-[11px] sm:min-w-[12rem] sm:!px-5 sm:!text-sm" : "w-full"}`}
      >
        <Icon name="assignment_add" className={`text-base ${compact ? "hidden sm:block" : ""}`} /> Create assignment
      </button>

      {open && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div
            className="absolute inset-0 bg-black/35 backdrop-blur-[2px]"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <form
            onSubmit={submit}
            role="dialog"
            aria-modal="true"
            className="modal-surface relative w-full max-w-lg card shadow-float"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-bold text-forest-900 text-lg">Create assignment</h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="text-ink-soft hover:text-ink p-1 rounded-lg hover:bg-mint-50"
                aria-label="Close"
              >
                <Icon name="close" className="text-lg" />
              </button>
            </div>
            {error && (
              <p role="alert" className="text-xs font-semibold text-red-700 bg-red-50 rounded-lg px-3 py-2">
                {error}
              </p>
            )}
            <DialogPages busy={busy} submitDisabled={pastDeadline} submitLabel={busy ? "Creating…" : "Create"} onCancel={() => setOpen(false)} beforeNext={page => {
              if (page === 1 && dueDate && !isFutureSchoolDateTime(dueDate, dueTime || "23:59")) { setError("Choose a future due date and time in Philippine time."); return false; }
              setError(null); return true;
            }}>
            <div className="space-y-3">
            <input name="title" required placeholder="Title" aria-label="Assignment title" className="input-field !bg-white" />
            <textarea
              name="instructions"
              rows={2}
              placeholder="Instructions (optional)"
              className="input-field !bg-white resize-y"
            />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="col-span-2 text-sm font-bold text-ink">
                Points
                <PointsInput defaultValue={100} className="!bg-white mt-1" />
              </label>
              <div className="min-w-0 space-y-1">
                <label htmlFor="assignment-due-date" className="text-sm font-bold text-ink">Due date</label>
                <DatePicker id="assignment-due-date" name="dueDate" value={dueDate} onChange={setDueDate} minDate={schoolDateKey(new Date(now))} />
              </div>
              <div className="min-w-0 space-y-1">
                <label htmlFor="assignment-due-time" className="text-sm font-bold text-ink">Due time</label>
                <TimePicker id="assignment-due-time" name="dueTime" value={dueTime} onChange={setDueTime} minMinutes={minimumSchoolTime(dueDate, new Date(now))} />
                {pastDeadline && <p className="text-xs font-semibold text-red-700">Choose a future time in Philippine time.</p>}
              </div>
            </div>
            <div>
              <label className="text-sm font-bold text-ink block mb-1">Files (optional)</label>
              <FileDropZone files={files} onChange={setFiles} disabled={busy} />
            </div>
            </DialogPages>
          </form>
        </div>
      )}
    </>
  );
}

