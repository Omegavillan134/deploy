"use client";

import { useId, useRef, useState, type ReactNode } from "react";
import { UPLOAD_ACCEPT, uploadContentError, uploadSelectionError } from "@/lib/upload-rules";
import Icon from "./Icon";

export default function FileDropZone({ files, onChange, disabled = false, maxFiles = 10, children }: { files: File[]; onChange: (files: File[]) => void; disabled?: boolean; maxFiles?: number; children?: ReactNode }) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const dragDepth = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [checking, setChecking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const add = async (incoming: File[]) => {
    if (disabled || checking) return;
    const next = [...files];
    for (const file of incoming) if (!next.some((item) => item.name === file.name && item.size === file.size && item.lastModified === file.lastModified)) next.push(file);
    const message = next.length > maxFiles ? `Choose up to ${maxFiles} file${maxFiles === 1 ? "" : "s"}.` : uploadSelectionError(next);
    setError(message);
    if (message) return;
    setChecking(true);
    try {
      for (const file of incoming) {
        const problem = uploadContentError(file.name, new Uint8Array(await file.arrayBuffer()));
        if (problem) { setError(problem); return; }
      }
      onChange(next);
    } catch { setError("Could not read this file. Please choose it again."); }
    finally { setChecking(false); }
  };
  return (
    <div className="space-y-2" onDragEnter={(event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault(); event.stopPropagation();
      if (!disabled && event.dataTransfer.types.includes("Files")) { dragDepth.current++; setDragging(true); }
    }} onDragOver={(event) => {
      if (!event.dataTransfer.types.includes("Files")) return;
      event.preventDefault(); event.stopPropagation(); event.dataTransfer.dropEffect = disabled ? "none" : "copy";
    }} onDragLeave={(event) => {
      if (!dragDepth.current) return;
      event.preventDefault(); event.stopPropagation();
      dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setDragging(false);
    }} onDrop={(event) => {
      if (!event.dataTransfer.types.includes("Files") && !event.dataTransfer.files.length) return;
      event.preventDefault(); event.stopPropagation(); dragDepth.current = 0; setDragging(false);
      if (Array.from(event.dataTransfer.items).some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
        setError("Folders are not allowed. Choose individual files."); return;
      }
      if (!disabled && !checking) void add(Array.from(event.dataTransfer.files));
    }}>
      <input ref={input} id={id} type="file" accept={UPLOAD_ACCEPT} multiple={maxFiles !== 1} disabled={disabled || checking} className="hidden" aria-label="Upload files"
        onChange={(event) => { void add(Array.from(event.target.files ?? [])); event.target.value = ""; }} />
      {children && <div className="relative">
        {children}
        {dragging && <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-forest-700 bg-mint-100 text-forest-900" role="status"><Icon name="upload_file" className="text-3xl" /><span className="text-sm font-bold">Drop files here</span></div>}
      </div>}
      <button type="button" disabled={disabled || checking} onClick={() => input.current?.click()}
        className={children ? "btn-outline btn-sm" : `flex w-full flex-col items-center justify-center gap-1 rounded-xl border-2 border-dashed px-3 py-3 text-center transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700 disabled:opacity-50 ${dragging ? "border-forest-700 bg-mint-100" : "border-mint-300 bg-mint-50/50 hover:border-forest-700 hover:bg-mint-50"}`}>
        <Icon name="upload_file" className="text-xl text-forest-700" />
        <span className="text-sm font-bold text-forest-900">{children ? "Attach files" : dragging ? "Drop files here" : "Drop files here or browse"}</span>
        {!children && <span className="text-[11px] text-ink-soft">Up to {maxFiles} file{maxFiles === 1 ? "" : "s"} · 4 MB total</span>}
      </button>
      {checking && <p role="status" className="text-xs text-ink-soft">Checking files…</p>}
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
      {files.length > 0 && <div>
        <p className="mb-1 text-xs font-semibold text-forest-800" aria-live="polite">{files.length} file{files.length === 1 ? "" : "s"} selected</p>
        <ul aria-label="Selected files" className="file-drop-list max-h-20 overflow-y-auto overflow-x-hidden hide-scrollbar rounded-lg border border-mint-100 divide-y divide-mint-50">
          {files.map((file, index) => <li key={`${file.name}-${file.size}-${file.lastModified}`} className="flex items-center gap-2 px-2 py-1.5">
            <span className="min-w-0 flex-1 truncate text-xs text-ink" title={file.name}>{file.name}</span>
            <span className="shrink-0 text-[10px] text-ink-soft">{Math.max(1, Math.ceil(file.size / 1024))} KB</span>
            <button type="button" disabled={disabled || checking} aria-label={`Remove ${file.name}`} onClick={() => { onChange(files.filter((_, i) => i !== index)); setError(null); }} className="shrink-0 rounded p-1 text-ink-soft hover:bg-red-50 hover:text-red-700"><Icon name="close" className="text-sm" /></button>
          </li>)}
        </ul>
      </div>}
    </div>
  );
}

