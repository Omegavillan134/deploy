"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import Icon from "@/components/ui/Icon";
import DialogPages from "@/components/ui/DialogPages";
import FileDropZone from "@/components/ui/FileDropZone";
import FormDialog from "@/components/ui/FormDialog";

export default function PostAnnouncement({ classId }: { classId: string; }) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [files, setFiles] = useState<File[]>([]);
  const close = () => { if (!busy) setOpen(false); };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();  setBusy(true); setError(null);
    const data = new FormData(event.currentTarget);
    for (const file of files) data.append("files", file);
    try {
      const res = await fetch(`/api/classes/${classId}/announcements`, { method: "POST", body: data });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) { setError(result.error ?? "Could not post announcement."); return; }
      setOpen(false); setFiles([]); router.refresh();
    } catch { setError("Could not post announcement. Check your connection and try again."); }
    finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" onClick={() => { setError(null); setFiles([]); setOpen(true); }} className="btn-primary btn-sm w-full self-start justify-center"><Icon name="campaign" className="text-base" /> Announce something</button>
      <FormDialog open={open} onClose={close} labelledBy={`${id}-heading`}>
        <form onSubmit={submit} className="modal-surface">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`${id}-heading`} className="text-lg font-bold text-forest-900">Post an announcement</h2>
            <button type="button" disabled={busy} onClick={close} aria-label="Close announcement form" className="rounded-lg p-1.5 text-ink-soft hover:bg-mint-50"><Icon name="close" className="text-lg" /></button>
          </div>
          <DialogPages busy={busy} submitLabel={busy ? "Posting…" : "Post announcement"} onCancel={close}
            messages={error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor={`${id}-title`} className="text-sm font-semibold text-ink">Title</label>
                <input id={`${id}-title`} name="title" required maxLength={140} placeholder="Announcement title" className="input-field !bg-white" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor={`${id}-message`} className="text-sm font-semibold text-ink">Message</label>
                <textarea id={`${id}-message`} name="body" required maxLength={10000} rows={3} placeholder="Write your announcement…" className="input-field !bg-white" />
              </div>
            </div>
            <div className="space-y-1.5">
              <p className="text-sm font-semibold text-ink">Attach files <span className="font-normal text-ink-soft">(optional)</span></p>
              <FileDropZone files={files} onChange={setFiles} disabled={busy} />
            </div>
          </DialogPages>
        </form>
      </FormDialog>
    </>
  );
}
