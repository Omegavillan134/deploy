"use client";

import { useMemo, useState } from "react";
import { availableTimeOptions, constrainTime, displayTime, timeParts, timeValue } from "@/lib/time-picker";
import PickerPopover from "./PickerPopover";
import WheelPicker from "./WheelPicker";

export default function TimePicker({ id, name, value, onChange, minMinutes = 0 }: { id: string; name: string; value: string; onChange: (value: string) => void; minMinutes?: number }) {
  const [open, setOpen] = useState(false);
  const [draft, setDraft] = useState(() => timeParts(value));
  const selected = constrainTime(draft, minMinutes);
  const { hour, minute, period } = selected;
  const options = useMemo(() => availableTimeOptions({ hour, minute, period }, minMinutes), [hour, minute, period, minMinutes]);
  const unavailable = minMinutes >= 1440;
  const update = (next: Partial<typeof draft>) => setDraft(constrainTime({ ...selected, ...next }, minMinutes));
  const show = (next: boolean) => { if (next) setDraft(constrainTime(timeParts(value), minMinutes)); setOpen(next); };
  return (
    <>
      <input type="hidden" name={name} value={value} />
      <PickerPopover id={id} label="Time" icon="schedule" placeholder="Choose a time" display={displayTime(value)} open={open} onOpenChange={show} preferredHeight={350}>
        {(close) => (
          <>
            <h3 className="mb-3 text-sm font-bold text-forest-900">Select time</h3>
            {unavailable ? <p role="status" className="py-6 text-sm text-ink">No future times remain on this date. Choose a later date.</p> : (
              <div className="grid grid-cols-3 gap-2">
                <WheelPicker label="Hour" value={hour} onChange={(hour) => update({ hour })} options={options.hours} />
                <WheelPicker label="Minute" value={minute} onChange={(minute) => update({ minute })} options={options.minutes} />
                <div className="min-w-0">
                  <p className="mb-2 text-center text-xs font-semibold text-ink-soft">AM/PM</p>
                  <div role="group" aria-label="AM/PM" className="flex flex-col justify-center gap-2" style={{ height: "var(--wheel-height, 180px)" }}>
                    {["AM", "PM"].map((choice) => (
                      <button key={choice} type="button" aria-pressed={period === choice} disabled={choice === "AM" && minMinutes >= 720}
                        onClick={() => update({ period: choice })}
                        className={`rounded-xl border px-2 py-2.5 text-sm font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700 ${period === choice ? "border-forest-700/30 bg-mint-100 text-forest-900" : "border-mint-200 bg-white text-ink-soft hover:bg-mint-50"}`}
                      >{choice}</button>
                    ))}
                  </div>
                </div>
              </div>
            )}
            <div className="mt-4 flex items-center justify-between border-t border-mint-100 pt-3">
              <button type="button" className="text-xs font-semibold text-ink-soft hover:text-forest-800" onClick={() => { onChange(""); close(); }}>Clear</button>
              <button type="button" disabled={unavailable} className="btn-primary btn-sm" onClick={() => { if (!unavailable) { onChange(timeValue(hour, minute, period)); close(); } }}>Set time</button>
            </div>
          </>
        )}
      </PickerPopover>
    </>
  );
}
