"use client";

import { useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import Icon from "./Icon";

export default function SelectField({ id, name, label, value, onChange, options, disabled = false, compact = false, className = "", onBlur }: {
  id?: string; name?: string; label: string; value: string;
  onChange: (value: string) => void;
  options: { value: string; label: string }[];
  disabled?: boolean;
  compact?: boolean;
  className?: string;
  onBlur?: () => void;
}) {
  const listId = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLUListElement>(null);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const selected = Math.max(0, options.findIndex((option) => option.value === value));

   
  useLayoutEffect(() => {
    if (!open || disabled || !panel.current || !trigger.current) return;
    const list = panel.current;
    const position = () => {
      const rect = trigger.current!.getBoundingClientRect();
      const viewportHeight = window.visualViewport?.height ?? window.innerHeight;
      const below = viewportHeight - rect.bottom - 12;
      const above = rect.top - 12;
      const desiredHeight = Math.min(240, options.length * 44 + 14);
      const upwards = below < desiredHeight && above > below;
      const available = Math.max(0, upwards ? above : below);
      const maxHeight = Math.min(240, available);
      const width = Math.min(Math.max(rect.width, 160), window.innerWidth - 24);
      Object.assign(list.style, {
        left: `${Math.max(12, Math.min(rect.left, window.innerWidth - width - 12))}px`,
        top: `${upwards ? Math.max(12, rect.top - Math.min(desiredHeight, maxHeight) - 6) : rect.bottom + 6}px`,
        width: `${width}px`, maxHeight: `${maxHeight}px`,
      });
    };
    position();
    if (typeof list.showPopover === "function") {
      list.setAttribute("popover", "manual");
      list.showPopover();
    }
    window.addEventListener("resize", position);
    document.addEventListener("scroll", position, true);
    return () => {
      window.removeEventListener("resize", position);
      document.removeEventListener("scroll", position, true);
      if (list.matches(":popover-open")) list.hidePopover();
    };
  }, [open, disabled, options.length]);

  useEffect(() => { if (disabled) setOpen(false); }, [disabled]);

  useEffect(() => {
    if (!open) return;
    const dismiss = (event: PointerEvent) => {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", dismiss);
    return () => document.removeEventListener("pointerdown", dismiss);
  }, [open]);

  useEffect(() => {
    if (open) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: "nearest" });
  }, [open, active, listId]);

  const choose = (index: number) => {
    if (disabled || !options[index]) return;
    onChange(options[index].value);
    setOpen(false);
    trigger.current?.focus();
  };

  return (
    <div ref={root} className={`relative min-w-0 ${className}`}>
      {name && <input type="hidden" name={name} value={value} disabled={disabled} />}
      <button
        ref={trigger} id={id ?? `${listId}-trigger`} type="button" role="combobox" disabled={disabled}
        aria-label={label} aria-expanded={open} aria-controls={listId} aria-haspopup="listbox"
        aria-activedescendant={open ? `${listId}-${active}` : undefined}
        className={`input-field !bg-white flex items-center justify-between gap-3 text-left disabled:cursor-not-allowed disabled:opacity-50 ${compact ? "!px-3 !py-1.5 !text-xs font-semibold" : ""}`}
        onClick={() => { setActive(selected); setOpen(!open); }}
        onBlur={(event) => { if (!root.current?.contains(event.relatedTarget as Node)) setOpen(false); onBlur?.(); }}
        onKeyDown={(event) => {
          if (["ArrowDown", "ArrowUp", "Home", "End", "Enter", " ", "Escape"].includes(event.key)) {
            event.preventDefault();
            if (event.key === "Escape") {
              if (open) event.stopPropagation();
              setOpen(false);
            } else if (event.key === "Enter" || event.key === " ") {
              if (open) choose(active);
              else { setActive(selected); setOpen(true); }
            } else {
              setOpen(true);
              setActive(event.key === "Home" ? 0 : event.key === "End" ? options.length - 1
                : !open ? selected : (active + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length);
            }
          }
        }}
      >
        <span className="truncate">{options[selected]?.label}</span>
        <Icon name="expand_more" className={`shrink-0 text-forest-700 transition-transform ${open ? "rotate-180" : ""}`} />
      </button>
      {open && !disabled && (
        <ul ref={panel} id={listId} role="listbox" aria-label={label} style={{ position: "fixed", inset: "auto", margin: 0 }} className="z-[100] max-h-60 overflow-y-auto overscroll-contain hide-scrollbar rounded-xl border border-mint-100 bg-white p-1.5 text-ink shadow-float">
          {options.map((option, index) => (
            <li key={option.value} id={`${listId}-${index}`} role="option" aria-selected={value === option.value}
              onMouseDown={(event) => event.preventDefault()}
              onPointerMove={() => setActive(index)} onClick={() => choose(index)}
              className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm ${index === active ? "bg-mint-50 text-forest-900" : "text-ink"} ${value === option.value ? "font-bold" : "font-medium"}`}
            >
              <span>{option.label}</span>
              {value === option.value && <Icon name="check" className="text-base text-forest-700" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
