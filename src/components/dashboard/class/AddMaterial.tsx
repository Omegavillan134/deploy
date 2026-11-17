"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import Icon from "@/components/ui/Icon";
import DialogPages from "@/components/ui/DialogPages";
import FileDropZone from "@/components/ui/FileDropZone";
import FormDialog from "@/components/ui/FormDialog";

export default function AddMaterial({ classId, compact = false }: { classId: string; compact?: boolean }) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [source, setSource] = useState<"files" | "link">("link");
  const [files, setFiles] = useState<File[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const close = () => { if (!busy) setOpen(false); };
  const start = () => { setSource("link"); setFiles([]); setError(null); setOpen(true); };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    if (source === "files" && !files.length) { setError("Choose or drop at least one file."); return; }
    setBusy(true); setError(null);
    const data = new FormData(event.currentTarget);
    try {
      let res: Response;
      if (source === "files") {
        for (const file of files) data.append("files", file);
        res = await fetch(`/api/classes/${classId}/materials`, { method: "POST", body: data });
      } else {
        res = await fetch(`/api/classes/${classId}/materials`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: data.get("title"), kind: "link", url: data.get("url") }) });
      }
      const result = await res.json().catch(() => ({}));
      if (!res.ok) { setError(result.error ?? "Could not add material."); return; }
      setOpen(false); setFiles([]); router.refresh();
    } catch { setError("Could not add material. Check your connection and try again."); }
    finally { setBusy(false); }
  };

  return (
    <>
      <button type="button" onClick={start} className={`btn-outline btn-sm self-start justify-center ${compact ? "whitespace-nowrap !px-3 !py-2 !text-[11px] sm:min-w-[12rem] sm:!px-5 sm:!text-sm" : "w-full"}`}><Icon name="upload_file" className={`text-base ${compact ? "hidden sm:block" : ""}`} />{compact ? "Create material" : "Add material"}</button>
      <FormDialog open={open} onClose={close} labelledBy={`${id}-heading`}>
        <form onSubmit={submit} className="modal-surface">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`${id}-heading`} className="text-lg font-bold text-forest-900">Add material</h2>
            <button type="button" disabled={busy} onClick={close} aria-label="Close material form" className="rounded-lg p-1.5 text-ink-soft hover:bg-mint-50"><Icon name="close" className="text-lg" /></button>
          </div>
          <DialogPages busy={busy} submitDisabled={(source === "files" && files.length === 0)} submitLabel={busy ? "Adding…" : "Add material"} onCancel={close}
            messages={error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor={`${id}-title`} className="text-sm font-semibold text-ink">Title</label>
                <input id={`${id}-title`} name="title" required maxLength={140} placeholder="e.g. Week 4 slides" className="input-field !bg-white" />
              </div>
              <div role="group" aria-label="Material source" className="grid grid-cols-2 gap-2">
                {(["link", "files"] as const).map((option) => <button key={option} type="button" disabled={busy} aria-pressed={source === option} onClick={() => { setSource(option); setError(null); }}
                  className={`rounded-xl border px-3 py-2 text-sm font-bold transition-colors ${source === option ? "border-forest-700/30 bg-mint-100 text-forest-900" : "border-mint-200 bg-white text-ink-soft hover:bg-mint-50"}`}>
                  {option === "files" ? "File" : "Link"}
                </button>)}
              </div>
            </div>
            <div className="space-y-3">
              {source === "files" ? <FileDropZone files={files} onChange={setFiles} disabled={busy} /> : <>
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-url`} className="text-sm font-semibold text-ink">URL</label>
                  <input id={`${id}-url`} name="url" type="url" required maxLength={1000} placeholder="https://…" className="input-field !bg-white" />
                </div>
              </>}
            </div>
          </DialogPages>
        </form>
      </FormDialog>
    </>
  );
}
