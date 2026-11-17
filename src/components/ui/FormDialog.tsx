"use client";

import { useEffect, useRef, type ReactNode } from "react";

export default function FormDialog({ open, onClose, labelledBy, children }: { open: boolean; onClose: () => void; labelledBy: string; children: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!open) { ref.current?.close(); return; }
    ref.current?.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previous; };
  }, [open]);
  return (
    <dialog ref={ref} aria-labelledby={labelledBy} onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}
      className="m-auto w-full max-h-[calc(100dvh-24px)] max-w-lg overflow-hidden rounded-2xl border-0 bg-white p-0 text-ink shadow-float backdrop:bg-black/35 backdrop:backdrop-blur-[2px]"
      style={{ maxWidth: "min(32rem, calc(100vw - 2rem))" }}>
      {open && children}
    </dialog>
  );
}
