"use client";

import { useId, useRef, useState } from "react";
import { calendarDateFromKey, schoolDateKey } from "@/lib/calendar-date";
import Icon from "./Icon";
import PickerPopover from "./PickerPopover";

const dateKey = (day: Date) => `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;

export default function DatePicker({ id, name, value, onChange, required = false, minDate }: {
  id: string; name: string; value: string; onChange: (value: string) => void; required?: boolean; minDate?: string;
}) {
  const headingId = useId();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => calendarDateFromKey(value || schoolDateKey()));
  const [focused, setFocused] = useState(value || schoolDateKey());
  const pendingFocus = useRef<string | null>(null);
  const today = schoolDateKey();
  const start = new Date(month.getFullYear(), month.getMonth(), 1);
  const first = new Date(start);
  first.setDate(1 - start.getDay());
  const count = Math.ceil((start.getDay() + new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate()) / 7) * 7;
  const days = Array.from({ length: count }, (_, index) => new Date(first.getFullYear(), first.getMonth(), first.getDate() + index));
  const label = month.toLocaleDateString("en-PH", { month: "long", year: "numeric" });
  const show = (next: boolean) => {
    if (next) {
      const initial = value && (!minDate || value >= minDate) ? value : minDate && minDate > today ? minDate : today;
      setMonth(calendarDateFromKey(initial));
      setFocused(initial);
    }
    setOpen(next);
  };
  const moveMonth = (offset: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + offset, 1);
    if (minDate && dateKey(next).slice(0, 7) < minDate.slice(0, 7)) return;
    setMonth(next);
    setFocused(minDate && dateKey(next) < minDate ? minDate : dateKey(next));
  };

  return (
    <>
      <input type="hidden" name={name} value={value} />
      <PickerPopover id={id} label="Date" icon="calendar_month" display={value ? calendarDateFromKey(value).toLocaleDateString("en-PH", { month: "2-digit", day: "2-digit", year: "numeric" }) : ""}
        placeholder="Select date" open={open} onOpenChange={show} required={required} preferredHeight={365}>
        {(close) => (
          <>
            <div className="mb-3 flex items-center justify-between gap-2">
              <button type="button" aria-label="Previous month" disabled={!!minDate && dateKey(start).slice(0, 7) <= minDate.slice(0, 7)} onClick={() => moveMonth(-1)} className="rounded-lg p-1.5 text-forest-800 hover:bg-mint-50 disabled:opacity-35 disabled:cursor-not-allowed"><Icon name="chevron_left" /></button>
              <h3 id={headingId} aria-live="polite" className="text-sm font-bold text-forest-900">{label}</h3>
              <button type="button" aria-label="Next month" onClick={() => moveMonth(1)} className="rounded-lg p-1.5 text-forest-800 hover:bg-mint-50"><Icon name="chevron_right" /></button>
            </div>
            <div className="mb-1 grid grid-cols-7 text-center text-[10px] font-bold text-ink-soft" aria-hidden="true">
              {["Su", "Mo", "Tu", "We", "Th", "Fr", "Sa"].map((day) => <span key={day}>{day}</span>)}
            </div>
            <div role="group" aria-labelledby={headingId} className="date-grid grid grid-cols-7 gap-1">
              {days.map((day) => {
                const key = dateKey(day);
                const selected = key === value;
                return (
                  <button key={key} type="button" data-picker-focus={key === focused ? "" : undefined}
                    disabled={!!minDate && key < minDate}
                    ref={(node) => { if (node && pendingFocus.current === key) { node.focus(); pendingFocus.current = null; } }}
                    tabIndex={key === focused ? 0 : -1}
                    aria-label={day.toLocaleDateString("en-PH", { weekday: "long", year: "numeric", month: "long", day: "numeric" })}
                    aria-pressed={selected} aria-current={key === today ? "date" : undefined}
                    onClick={() => { onChange(key); close(); }}
                    onKeyDown={(event) => {
                      if (!["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown", "Home", "End", "PageUp", "PageDown"].includes(event.key)) return;
                      event.preventDefault();
                      const next = new Date(day);
                      if (event.key === "PageUp" || event.key === "PageDown") {
                        next.setDate(1); next.setMonth(next.getMonth() + (event.key === "PageDown" ? 1 : -1));
                        next.setDate(Math.min(day.getDate(), new Date(next.getFullYear(), next.getMonth() + 1, 0).getDate()));
                      } else {
                        const offset: Record<string, number> = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -7, ArrowDown: 7, Home: -day.getDay(), End: 6 - day.getDay() };
                        next.setDate(next.getDate() + offset[event.key]);
                      }
                      const allowed = minDate && dateKey(next) < minDate ? calendarDateFromKey(minDate) : next;
                      pendingFocus.current = dateKey(allowed); setFocused(dateKey(allowed)); setMonth(allowed);
                    }}
                    className={`flex h-8 min-w-0 items-center justify-center rounded-lg text-xs font-semibold outline-none focus-visible:ring-2 focus-visible:ring-forest-700 focus-visible:ring-offset-1 disabled:opacity-30 disabled:cursor-not-allowed ${selected ? "bg-forest-800 text-white" : key === today ? "bg-mint-100 text-forest-900 ring-1 ring-inset ring-forest-700" : day.getMonth() !== month.getMonth() ? "font-normal text-ink-soft hover:bg-mint-50" : "text-ink hover:bg-mint-50 hover:text-forest-900"}`}
                  >{day.getDate()}</button>
                );
              })}
            </div>
            <div className="mt-3 flex items-center justify-between border-t border-mint-100 pt-3">
              <button type="button" className="text-xs font-semibold text-ink-soft hover:text-forest-800" onClick={() => { onChange(""); close(); }}>Clear</button>
              <button type="button" disabled={!!minDate && today < minDate} className="rounded-full bg-mint-100 px-3 py-1.5 text-xs font-bold text-forest-800 hover:bg-mint-200 disabled:opacity-35" onClick={() => { onChange(today); close(); }}>Choose today</button>
            </div>
          </>
        )}
      </PickerPopover>
    </>
  );
}
