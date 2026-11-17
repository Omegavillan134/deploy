"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

 
export default function DialogPages({ children, busy, submitLabel, onCancel, beforeNext, messages, submitDisabled = false }: {
  children: ReactNode; busy: boolean; submitLabel: string; onCancel: () => void;
  beforeNext?: (page: number) => boolean;
  messages?: ReactNode;
  submitDisabled?: boolean;
}) {
  const pages = Children.toArray(children);
  const [compact, setCompact] = useState(false);
  const [page, setPage] = useState(0);
  const [valid, setValid] = useState(false);
  const [pageValid, setPageValid] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const form = root.current?.closest("form");
    if (!form) return;
    const update = () => {
      const fields = Array.from(form.querySelectorAll<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>("input, textarea, select"));
      const isValid = (field: HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement) => field.disabled || field.type === "hidden" || ((!field.required || !!field.value.trim()) && field.validity.valid);
      setValid(fields.every(isValid));
      setPageValid(fields.filter(field => field.closest("[data-dialog-page]")?.getAttribute("data-dialog-page") === String(page)).every(isValid));
    };
    update();
    form.addEventListener("input", update);
    form.addEventListener("change", update);
    return () => { form.removeEventListener("input", update); form.removeEventListener("change", update); };
  });
  useEffect(() => {
    const media = window.matchMedia("(max-width: 639px), (max-height: 799px)");
    const update = () => setCompact(media.matches);
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);

  const next = () => {
    const current = root.current?.querySelector(`[data-dialog-page="${page}"]`);
    const fields = current?.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>("input, textarea, select");
    if (fields) for (const field of fields) if (!field.reportValidity()) return;
    if (beforeNext && !beforeNext(page)) return;
    setPage((currentPage) => Math.min(currentPage + 1, pages.length - 1));
  };

  return (
    <div ref={root} className="dialog-pages" onKeyDown={(event) => {
      if (compact && page < pages.length - 1 && event.key === "Enter" && event.target instanceof HTMLInputElement && !event.defaultPrevented) {
        event.preventDefault(); next();
      }
    }} onInvalidCapture={(event) => {
      const target = event.target as HTMLInputElement;
      const index = Number(target.closest("[data-dialog-page]")?.getAttribute("data-dialog-page"));
      if (compact && index !== page) {
        event.preventDefault(); setPage(index);
        requestAnimationFrame(() => target.focus());
      }
    }}>
      {pages.map((content, index) => (
        <div key={index} data-dialog-page={index} hidden={compact && page !== index} className="dialog-page space-y-3">
          {content}
        </div>
      ))}
      {messages}
      <div className="modal-actions flex items-center gap-2">
        {compact && page > 0 && <button type="button" disabled={busy} onClick={() => setPage(page - 1)} className="btn-outline btn-sm !px-3">Back</button>}
        {compact && page < pages.length - 1 ? (
          <button key="next" type="button" disabled={busy || !pageValid} onClick={(event) => { event.preventDefault(); next(); }} className="btn-primary btn-sm flex-1 !px-3">Next</button>
        ) : (
          <button key="submit" type="submit" disabled={busy || submitDisabled || !valid} className="btn-primary btn-sm flex-1 !px-3 disabled:opacity-60">{submitLabel}</button>
        )}
        <button type="button" disabled={busy} onClick={onCancel} className="btn-outline btn-sm !px-3">Cancel</button>
      </div>
      {compact && pages.length > 1 && <span className="sr-only" aria-live="polite">Step {page + 1} of {pages.length}</span>}
    </div>
  );
}
