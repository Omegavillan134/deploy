"use client";

import { useEffect, useId, useLayoutEffect, useRef, type ReactNode } from "react";
import Icon from "./Icon";

export default function PickerPopover({ id, label, display, placeholder, icon, open, onOpenChange, children, required = false, preferredHeight = 340 }: {
  id: string; label: string; display: string; placeholder: string; icon: string;
  open: boolean; onOpenChange: (open: boolean) => void;
  children: (close: () => void) => ReactNode;
  required?: boolean; preferredHeight?: number;
}) {
  const popupId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const close = () => { onOpenChange(false); trigger.current?.focus(); };

  useLayoutEffect(() => {
    const popup = panel.current;
    if (!open || !popup || !trigger.current) return;
    const position = () => {
      const rect = field.current!.getBoundingClientRect();
      const height = window.visualViewport?.height ?? window.innerHeight;
      const below = height - rect.bottom - 12;
      const above = rect.top - 12;
      const centered = Math.max(above, below) < preferredHeight;
      const up = below < preferredHeight && above > below;
      const available = Math.max(0, centered ? height - 24 : up ? above : below);
      const width = Math.min(320, window.innerWidth - 24);
      Object.assign(popup.style, {
        left: `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`,
        top: `${centered ? Math.max(12, (height - Math.min(preferredHeight, available)) / 2) : up ? Math.max(12, rect.top - Math.min(preferredHeight, available) - 6) : rect.bottom + 6}px`,
        width: `${width}px`, maxHeight: `${available}px`,
      });
    };
    position();
    popup.setAttribute("popover", "manual");
    popup.showPopover();
    popup.querySelector<HTMLElement>("[data-picker-focus]")?.focus();
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
      if (popup.matches(":popover-open")) popup.hidePopover();
    };
  }, [open, preferredHeight]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) onOpenChange(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open, onOpenChange]);

  return (
    <div ref={root} className="min-w-0" onKeyDown={(event) => {
      if (open && event.key === "Escape" && !event.defaultPrevented) {
        event.preventDefault(); event.stopPropagation(); close();
      }
    }}>
      <div ref={field} className="relative">
      <button ref={trigger} id={id} type="button" aria-label={label}
        aria-haspopup="dialog" aria-expanded={open} aria-controls={popupId} aria-describedby={required ? `${popupId}-required` : undefined}
        onClick={() => onOpenChange(!open)}
        className="picker-trigger input-field !bg-white flex items-center justify-between gap-2 text-left"
      >
        <span className={`truncate ${display ? "text-ink" : "text-ink-soft"}`}>{display || placeholder}</span>
        <Icon name={icon} className="text-lg text-forest-700" />
      </button>
      </div>
      {required && <span id={`${popupId}-required`} className="sr-only">Required</span>}
      {open && (
        <div ref={panel} id={popupId} role="dialog" aria-label={label === "Date" ? "Choose a date" : "Choose a time"}
          style={{ position: "fixed", inset: "auto", margin: 0 }}
          className="picker-surface z-[110] overflow-hidden rounded-2xl border border-mint-200 bg-white p-4 text-ink shadow-float"
        >
          {children(close)}
        </div>
      )}
    </div>
  );
}
