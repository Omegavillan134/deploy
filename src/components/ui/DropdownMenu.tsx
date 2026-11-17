"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/ui/Icon";

export type MenuEntry =
  | { kind: "link"; href: string; label: string; icon?: string }
  | { kind: "action"; label: string; icon?: string; onSelect: () => void }
  | { kind: "divider" };

export default function DropdownMenu({
  trigger,
  items,
}: {
  trigger: ReactNode;
  items: MenuEntry[];
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const cls =
    "grid w-full grid-cols-[20px_minmax(0,1fr)] items-center gap-2 px-3 py-3 text-left text-[13px] font-medium text-ink transition-colors hover:bg-mint-50 hover:text-forest-800";

  return (
    <div ref={ref} className="static shrink-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label="Profile menu"
        className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft transition-colors hover:bg-mint-100 hover:text-forest-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700"
      >
        {trigger}
      </button>
      {open && (
        <div
          role="menu"
          className="absolute inset-x-0 bottom-full z-50 mb-2 overflow-hidden rounded-xl border border-mint-200 bg-white shadow-float"
        >
          {items.map((it, i) =>
            it.kind === "divider" ? (
              <div key={i} className="border-t border-mint-100" />
            ) : it.kind === "link" ? (
              <Link key={i} role="menuitem" href={it.href} onClick={() => setOpen(false)} className={cls}>
                {it.icon && <Icon name={String(it.icon)} className=" text-lg" />}
                <span>{it.label}</span>
              </Link>
            ) : (
              <button
                key={i}
                role="menuitem"
                type="button"
                onClick={() => {
                  setOpen(false);
                  it.onSelect();
                }}
                className={cls}
              >
                {it.icon && <Icon name={String(it.icon)} className=" text-lg" />}
                <span>{it.label}</span>
              </button>
            )
          )}
        </div>
      )}
    </div>
  );
}

