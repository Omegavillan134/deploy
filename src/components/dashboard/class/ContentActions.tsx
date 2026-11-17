"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import FormDialog from "@/components/ui/FormDialog";
import DialogPages from "@/components/ui/DialogPages";
import DatePicker from "@/components/ui/DatePicker";
import TimePicker from "@/components/ui/TimePicker";
import FileDropZone from "@/components/ui/FileDropZone";
import PointsInput from "@/components/ui/PointsInput";
import { minimumSchoolTime, schoolDateKey, schoolDateTime } from "@/lib/calendar-date";
import { schoolTimeMinutes } from "@/lib/calendar-order";

function dueFields(value?: string | null) {
  if (!value) return { date: "", time: "" };
  const due = new Date(value);
  const minutes = schoolTimeMinutes(due);
  return { date: schoolDateKey(due), time: `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}` };
}

type Item = { id: string; title: string; body?: string; instructions?: string | null; points?: number; dueAt?: string | null; url?: string; attachments?: { id: string; fileName: string }[] };
export default function ContentActions({ classId, kind, item }: { classId: string; kind: "announcements" | "assignments" | "materials"; item: Item; }) {
  const id = useId();
  const router = useRouter();
  const [mode, setMode] = useState<"edit" | "delete" | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [body, setBody] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (mode !== "edit" || kind !== "assignments") return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [mode, kind]);
  const [source, setSource] = useState<"link" | "file">("link");
  const [files, setFiles] = useState<File[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const noun = kind === "announcements" ? "announcement" : kind === "assignments" ? "assignment" : "material";
  const close = () => { if (!busy) setMode(null); };
  function start(next: "edit" | "delete") {
    setError(""); setFiles([]); setRemoved([]);
    setSource(item.url?.startsWith("/api/attachments/") ? "file" : "link");
    const parsed = new DOMParser().parseFromString((item.body || "").replace(/<br\s*\/?\s*>/gi, "\n").replace(/<\/p>/gi, "\n"), "text/html");
    setBody(parsed.body.textContent || "");
    const due = dueFields(item.dueAt);
    setDate(due.date);
    setTime(due.time);
    setMode(next);
  }
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (busy) return;
    const data = new FormData(event.currentTarget);
    if (kind === "assignments") {
      data.delete("dueDate"); data.delete("dueTime");
      const previous = dueFields(item.dueAt);
      const unchanged = date === previous.date && time === previous.time;
      const due = date ? schoolDateTime(date, time || "23:59") : null;
      if (date && (!due || (!unchanged && due.getTime() <= Date.now()))) {
        setError("Choose a future due date and time in Philippine time."); return;
      }
      data.set("dueAt", unchanged ? item.dueAt || "" : due?.toISOString() || "");
    }
    if (kind === "materials") data.set("source", source);
    for (const file of files) data.append("files", file);
    for (const attachment of removed) data.append("removeAttachments", attachment);
    await request("PATCH", data);
  }
  async function request(method: "PATCH" | "DELETE", data?: FormData) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      const res = await fetch(`/api/classes/${classId}/${kind}/${item.id}`, { method, body: data });
      if (!res.ok) { setError(method === "DELETE" ? "Could not delete this item. Please try again." : "Could not save changes. Check the fields and try again."); return; }
      setMode(null); router.refresh();
    } catch { setError("Could not update this item. Check your connection and try again."); }
    finally { setBusy(false); }
  }
  const messages = <>
    
    {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
  </>;
  return <>
    <div className="flex shrink-0 flex-wrap gap-2" aria-label={`Manage ${item.title}`}>
      <button type="button" className="rounded-lg border border-mint-200 px-3 py-1.5 text-xs font-semibold text-forest-800 hover:bg-mint-50" aria-label={`Edit ${noun}: ${item.title}`} onClick={() => start("edit")}>Edit</button>
      <button type="button" className="rounded-lg border border-red-200 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-50" aria-label={`Delete ${noun}: ${item.title}`} onClick={() => start("delete")}>Delete</button>
    </div>
    <FormDialog open={mode !== null} onClose={close} labelledBy={`${id}-heading`}>
      {mode === "delete" ? <div className="modal-surface">
        <h2 id={`${id}-heading`} className="text-lg font-bold text-forest-900">Delete {noun}?</h2>
        <p className="break-words text-sm text-ink">Delete “{item.title}”? This cannot be undone.{kind === "assignments" ? " Its submissions, grades, and attached files will also be deleted." : " Its attached files will no longer be available."}</p>
        {messages}
        <div className="flex flex-wrap justify-end gap-2"><button type="button" disabled={busy} className="btn-outline btn-sm" onClick={close}>Cancel</button><button type="button" disabled={busy} className="btn-danger btn-sm" onClick={() => request("DELETE")}>{busy ? "Deleting…" : `Delete ${noun}`}</button></div>
      </div> : <form onSubmit={save} className="modal-surface">
        <h2 id={`${id}-heading`} className="text-lg font-bold text-forest-900">Edit {noun}</h2>
        <DialogPages busy={busy} submitLabel={busy ? "Saving…" : "Save changes"} onCancel={close} messages={messages}>
          <div className="space-y-3">
            <label className="block text-sm font-semibold text-ink">Title<input name="title" required maxLength={140} defaultValue={item.title} className="input-field mt-1" /></label>
            {kind === "announcements" && <label className="block text-sm font-semibold text-ink">Message<textarea name="body" required maxLength={10000} rows={3} defaultValue={body} className="input-field mt-1" /></label>}
            {kind === "assignments" && <label className="block text-sm font-semibold text-ink">Instructions<textarea name="instructions" maxLength={10000} rows={3} defaultValue={item.instructions || ""} className="input-field mt-1" /></label>}
            {kind === "materials" && <div role="group" aria-label="Material source" className="grid grid-cols-2 gap-2">{(["link", "file"] as const).map(value => <button type="button" key={value} aria-pressed={source === value} onClick={() => { setSource(value); setFiles([]); }} className={`rounded-lg border border-mint-200 px-3 py-2 text-sm font-semibold ${source === value ? "bg-mint-100 text-forest-900" : "text-ink-soft"}`}>{value === "link" ? "Link" : "File"}</button>)}</div>}
          </div>
          {kind === "assignments" && <div className="grid grid-cols-2 gap-3">
            <label className="col-span-2 text-sm font-semibold text-ink">Points<PointsInput defaultValue={item.points ?? 100} className="mt-1" /></label>
            <div className="min-w-0 space-y-1"><label htmlFor={`${id}-date`} className="text-sm font-semibold text-ink">Due date</label><DatePicker id={`${id}-date`} name="dueDate" value={date} minDate={schoolDateKey(new Date(now))} onChange={setDate} /></div>
            <div className="min-w-0 space-y-1"><label htmlFor={`${id}-time`} className="text-sm font-semibold text-ink">Due time (Philippine time)</label><TimePicker id={`${id}-time`} name="dueTime" value={time} onChange={setTime} minMinutes={minimumSchoolTime(date, new Date(now))} /></div>
          </div>}
          {kind === "materials" ? <div className="space-y-3">
            {source === "link" ? <label className="block text-sm font-semibold text-ink">URL<input name="url" type="url" required maxLength={1000} defaultValue={item.url?.startsWith("/api/attachments/") ? "" : item.url} className="input-field mt-1" /></label>
              : <><p className="text-sm font-semibold text-ink">Replacement file</p><FileDropZone files={files} onChange={setFiles} disabled={busy} maxFiles={1} />{item.url?.startsWith("/api/attachments/") && <p className="text-xs text-ink-soft">The current file is kept unless you choose a replacement.</p>}</>}
          </div> : <div className="space-y-3">
            <p className="text-sm font-semibold text-ink">Files</p>
            <FileDropZone files={files} onChange={setFiles} disabled={busy} />
          </div>}
          {Array.from({ length: Math.ceil((item.attachments?.length || 0) / 3) }, (_, page) => <div key={page} className="space-y-2"><p className="text-sm font-semibold text-ink">Existing files</p>{item.attachments?.slice(page * 3, page * 3 + 3).map(file => <label key={file.id} className="flex items-center gap-2 text-sm text-ink"><input type="checkbox" checked={removed.includes(file.id)} onChange={event => setRemoved(current => event.target.checked ? [...current, file.id] : current.filter(value => value !== file.id))} /><span className="min-w-0 break-words">Remove {file.fileName}</span></label>)}</div>)}
        </DialogPages>
      </form>}
    </FormDialog>
  </>;
}
