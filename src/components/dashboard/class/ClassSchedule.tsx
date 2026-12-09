"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import Icon from "@/components/ui/Icon";
import DatePicker from "@/components/ui/DatePicker";
import TimePicker from "@/components/ui/TimePicker";
import FormDialog from "@/components/ui/FormDialog";
import DialogPages from "@/components/ui/DialogPages";
import { calendarDateFromKey } from "@/lib/calendar-date";
import { displayTime } from "@/lib/time-picker";

type Meeting = {
  id: string;
  dayOfWeek: number;
  startTime: string;
  endTime: string;
  recurring: boolean;
  startsOn: string | null;
  endsOn: string | null;
};

const WEEKDAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

const formatDate = (key: string) =>
  calendarDateFromKey(key).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" });

export default function ClassSchedule({ classId, meetings, canEdit }: { classId: string; meetings: Meeting[]; canEdit: boolean }) {
  const router = useRouter();
  const id = useId();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("");
  const [endTime, setEndTime] = useState("");
  const [recurring, setRecurring] = useState(true);
  const [until, setUntil] = useState("");
  const [deleting, setDeleting] = useState<Meeting | null>(null);

  const close = () => { if (!busy) { setOpen(false); setDeleting(null); setError(null); } };

  const openAdd = () => {
    setDate(""); setStartTime(""); setEndTime(""); setRecurring(true); setUntil(""); setError(null); setOpen(true);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (!date || !startTime || !endTime) { setError("Choose a date and the start and end times."); return; }
    if (endTime <= startTime) { setError("The end time must be after the start time."); return; }
    if (recurring && until && until < date) { setError("The repeat limit must be on or after the class date."); return; }
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/classes/${classId}/meetings`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ date, startTime, endTime, recurring, until: recurring && until ? until : undefined }),
      });
      const result = await res.json().catch(() => ({}));
      if (!res.ok) { setError(result.error ?? "Could not save the schedule. Please try again."); return; }
      setOpen(false); router.refresh();
    } catch { setError("Could not save the schedule. Check your connection and try again."); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true); setError(null);
    try {
      const res = await fetch(`/api/classes/${classId}/meetings`, {
        method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: deleting.id }),
      });
      if (!res.ok) { setError("Could not remove the schedule. Please try again."); return; }
      setDeleting(null); router.refresh();
    } catch { setError("Could not remove the schedule. Check your connection and try again."); }
    finally { setBusy(false); }
  };

  return (
    <section className="card p-4 sm:p-6">
      <div className="flex items-center justify-between gap-3">
        <h2 className="font-bold text-forest-900">Class schedule</h2>
        {canEdit && <button type="button" className="btn-primary btn-sm" onClick={openAdd}><Icon name="add" className="text-lg" />Add schedule</button>}
      </div>
      {meetings.length ? (
        <ul className="mt-4 divide-y divide-mint-100" aria-label="Class schedule">
          {meetings.map((m) => {
            const when = m.recurring ? `Every ${WEEKDAYS[m.dayOfWeek] ?? "day"}` : m.startsOn ? formatDate(m.startsOn) : "One session";
            const rule = m.recurring
              ? [m.startsOn ? `From ${formatDate(m.startsOn)}` : null, m.endsOn ? `Until ${formatDate(m.endsOn)}` : "No end date"].filter(Boolean).join(" · ")
              : "One-time session";
            return (
              <li key={m.id} className="flex items-center gap-3 py-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mint-50 text-forest-800"><Icon name="schedule" className="text-xl" /></span>
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink">{when}</p>
                  <p className="text-xs text-ink-soft">{displayTime(m.startTime)} – {displayTime(m.endTime)} · {rule}</p>
                </div>
                {canEdit && (
                  <button type="button" disabled={busy} onClick={() => { setError(null); setDeleting(m); }} aria-label="Remove schedule" className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-ink-soft hover:bg-red-50 hover:text-red-700 disabled:opacity-50">
                    <Icon name="delete" className="text-lg" />
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="mt-4 text-sm text-ink-soft">No class schedule yet.{canEdit ? " Add the weekly time students should attend." : ""}</p>
      )}

      <FormDialog open={open} onClose={close} labelledBy={`${id}-add`}>
        <form onSubmit={submit} className="modal-surface">
          <div className="flex items-center justify-between gap-3">
            <h2 id={`${id}-add`} className="text-lg font-bold text-forest-900">Add class schedule</h2>
            <button type="button" onClick={close} disabled={busy} aria-label="Close schedule form" className="rounded-lg p-1.5 text-ink-soft hover:bg-mint-50"><Icon name="close" className="text-lg" /></button>
          </div>
          <DialogPages busy={busy} submitDisabled={!date || !startTime || !endTime} submitLabel={busy ? "Saving…" : "Save schedule"} onCancel={close}
            messages={error && <p role="alert" className="text-sm text-red-700">{error}</p>}>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor={`${id}-date`} className="text-sm font-semibold text-ink">Class date</label>
                <DatePicker id={`${id}-date`} name="date" value={date} onChange={setDate} required />
                <p className="text-xs text-ink-soft">The first day of class, or the single day for a one-time session.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-start`} className="text-sm font-semibold text-ink">Start time</label>
                  <TimePicker id={`${id}-start`} name="startTime" value={startTime} onChange={setStartTime} />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-end`} className="text-sm font-semibold text-ink">End time</label>
                  <TimePicker id={`${id}-end`} name="endTime" value={endTime} onChange={setEndTime} />
                </div>
              </div>
              <label className="flex min-h-10 items-center gap-3 text-sm font-medium text-ink">
                <input name="recurring" type="checkbox" checked={recurring} onChange={(event) => setRecurring(event.target.checked)} className="h-4 w-4 shrink-0 accent-forest-800" /> Repeat weekly
              </label>
              {recurring && (
                <div className="space-y-1.5">
                  <label htmlFor={`${id}-until`} className="text-sm font-semibold text-ink">Repeat until (optional)</label>
                  <DatePicker id={`${id}-until`} name="until" value={until} onChange={setUntil} minDate={date || undefined} />
                  <p className="text-xs text-ink-soft">Choose the last day this class appears on the calendar. Leave empty to keep it every week.</p>
                </div>
              )}
            </div>
          </DialogPages>
        </form>
      </FormDialog>

      <FormDialog open={!!deleting} onClose={close} labelledBy={`${id}-delete`}>
        <div className="modal-surface">
          <h2 id={`${id}-delete`} className="text-lg font-bold text-forest-900">Remove this schedule?</h2>
          <p className="text-sm text-ink">This removes the class session from the calendar.</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="modal-actions flex items-center gap-2">
            <button type="button" onClick={remove} disabled={busy} className="btn-danger btn-sm flex-1">{busy ? "Removing…" : "Remove"}</button>
            <button type="button" onClick={close} disabled={busy} className="btn-outline btn-sm">Cancel</button>
          </div>
        </div>
      </FormDialog>
    </section>
  );
}
