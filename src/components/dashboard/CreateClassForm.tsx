"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import Icon from "@/components/ui/Icon";

export default function CreateClassForm() {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [name, setName] = useState("");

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

  const submit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (busy || !name.trim()) return;
    setBusy(true);
    setError(null);
    const fd = new FormData(e.currentTarget);
    const res = await fetch("/api/classes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: fd.get("name"),
        section: fd.get("section"),
        description: fd.get("description"),
      }),
    });
    const data = await res.json().catch(() => ({}));
    setBusy(false);
    if (!res.ok) {
      setError(data.error ?? "Failed to create class.");
      return;
    }
    setOpen(false);
    router.refresh();
  };

  return (
    <>
      <button type="button" onClick={() => { setName(""); setOpen(true); }} className="btn-primary btn-sm">
        <Icon name="add" className="text-base" /> Create class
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
            aria-labelledby="create-class-title"
            className="modal-surface relative w-full max-w-md card shadow-float"
          >
            <div className="flex items-start justify-between gap-3">
              <h3 id="create-class-title" className="text-lg font-bold text-forest-900">
                Create a class
              </h3>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-lg p-1.5 text-ink-soft hover:bg-mint-50"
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
            <input
              name="name"
              value={name}
              onChange={event => setName(event.target.value)}
              required
              placeholder="Class name (e.g. CS 301 - Software Engineering)"
              className="input-field !bg-white"
            />
            <input
              name="section"
              placeholder="Section (e.g. BSCS-3A)"
              className="input-field !bg-white"
            />
            <input
              name="description"
              placeholder="Description (optional)"
              className="input-field !bg-white"
            />
            <div className="flex gap-3 pt-1">
              <button type="submit" disabled={busy || !name.trim()} className="btn-primary btn-sm flex-1 disabled:opacity-60">
                {busy ? "Creating…" : "Create"}
              </button>
              <button type="button" onClick={() => setOpen(false)} className="btn-outline btn-sm">
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}
    </>
  );
}
