"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Icon from "@/components/ui/Icon";
import SelectField from "@/components/ui/SelectField";
import DatePicker from "@/components/ui/DatePicker";
import TimePicker from "@/components/ui/TimePicker";
import DialogPages from "@/components/ui/DialogPages";
import { isFutureSchoolDateTime, minimumSchoolTime, schoolDateKey } from "@/lib/calendar-date";

export default function CalendarEventForm({ classes, isAdmin = false }: {
  classes: { id: string; name: string }[];
  isAdmin?: boolean;
  }) {
  const router = useRouter();
  const dialog = useRef<HTMLDialogElement>(null);
  const form = useRef<HTMLFormElement>(null);
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState(isAdmin ? "SCHOOL_EVENT" : "ACTIVITY");
  const [classId, setClassId] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!open) return;
    setNow(Date.now());
    const timer = window.setInterval(() => setNow(Date.now()), 1_000);
    return () => window.clearInterval(timer);
  }, [open]);
  const pastStart = !!date && !isFutureSchoolDateTime(date, time || "08:00", new Date(now));

  useEffect(() => {
    if (!open) { dialog.current?.close(); return; }
    dialog.current?.showModal();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => { document.body.style.overflow = previousOverflow; };
  }, [open]);

  const close = () => { if (!busy) setOpen(false); };
  const start = () => {
    form.current?.reset();
    setKind(isAdmin ? "SCHOOL_EVENT" : "ACTIVITY");
    setClassId("");
    setDate("");
    setTime("");
    setError(null);
    setOpen(true);
  };

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    if (!date) {
      setError("Choose an event date.");
      document.getElementById("event-date")?.focus();
      return;
    }
    if (!isFutureSchoolDateTime(date, time || "08:00")) {
      setError("Choose a future date and time in Philippine time."); return;
    }
    if (kind !== "SCHOOL_EVENT" && !classId) { setError("Choose a class for this event."); return; }
    setBusy(true);
    setError(null);
    const fd = new FormData(event.currentTarget);
    try {
      const res = await fetch("/api/events", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: fd.get("title"), kind, date: fd.get("date"), time: fd.get("time"),
          classId: kind === "SCHOOL_EVENT" ? undefined : classId || undefined,
          description: fd.get("description"),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) { setError(data.error ?? "Could not add event."); return; }
      setOpen(false);
      router.refresh();
    } catch {
      setError("Could not add event. Check your connection and try again.");
    } finally { setBusy(false); }
  };

  const kinds = [
    ...(isAdmin ? [{ value: "SCHOOL_EVENT", label: "School event" }] : []),
    { value: "ACTIVITY", label: "Activity" },
    { value: "CLASS", label: "Class session" },
    { value: "EXAM", label: "Exam" },
    { value: "PRESENTATION", label: "Presentation" },
    { value: "HOMEWORK", label: "Assignment" },
  ];

  return (
    <>
      <button type="button" onClick={start} className="btn-primary btn-sm">
        <Icon name="add" className="text-base" /> Add event
      </button>
      <dialog ref={dialog} aria-labelledby="add-event-title"
        onCancel={(event) => { event.preventDefault(); close(); }}
        onClick={(event) => { if (event.target === event.currentTarget) close(); }}
        className="m-auto w-full max-w-lg max-h-[calc(100dvh-24px)] overflow-hidden rounded-2xl border-0 bg-white p-0 text-ink shadow-float backdrop:bg-black/35 backdrop:backdrop-blur-[2px]"
        style={{ maxWidth: "min(32rem, calc(100vw - 2rem))" }}
      >
        <form ref={form} onSubmit={submit} className="modal-surface">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id="add-event-title" className="text-lg font-bold text-forest-900">Add an event</h2>
            </div>
            <button type="button" onClick={close} disabled={busy} aria-label="Close event form" className="rounded-lg p-1.5 text-ink-soft hover:bg-mint-50 disabled:opacity-50">
              <Icon name="close" className="text-lg" />
            </button>
          </div>
          {error && <p role="alert" className="rounded-lg bg-red-50 px-3 py-2 text-xs font-semibold text-red-700">{error}</p>}
          <DialogPages key={`pages-${open}`} busy={busy} submitDisabled={!date || pastStart || (kind !== "SCHOOL_EVENT" && !classId)} submitLabel={busy ? "Adding…" : "Add event"} onCancel={close}
            beforeNext={(page) => {
              if (page === 1 && !date) { setError("Choose an event date."); return false; }
              if (page === 1 && !isFutureSchoolDateTime(date, time || "08:00")) { setError("Choose a future date and time in Philippine time."); return false; }
              setError(null); return true;
            }}>
          <div className="space-y-3">
          <div className="space-y-1.5">
            <label htmlFor="event-title" className="text-sm font-semibold text-ink">Event title</label>
            <input autoFocus id="event-title" name="title" required maxLength={140} placeholder="e.g. Midterm examination" className="input-field !bg-white" />
          </div>
          <div className="space-y-1.5">
            <label htmlFor="event-kind" className="text-sm font-semibold text-ink">Event type</label>
            <SelectField key={`kind-${open}`} id="event-kind" name="kind" label="Event type" value={kind} onChange={setKind} options={kinds} />
          </div>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="event-date" className="text-sm font-semibold text-ink">Date</label>
              <DatePicker key={`date-${open}`} id="event-date" name="date" value={date} onChange={setDate} required minDate={schoolDateKey(new Date(now))} />
            </div>
            <div className="min-w-0 space-y-1.5">
              <label htmlFor="event-time" className="text-sm font-semibold text-ink">Time <span className="font-normal text-ink-soft">(optional)</span></label>
              <TimePicker key={`time-${open}`} id="event-time" name="time" value={time} onChange={setTime} minMinutes={minimumSchoolTime(date, new Date(now))} />
              {pastStart && <p className="text-xs font-semibold text-red-700">Choose a future time in Philippine time.</p>}
            </div>
          </div>
          <div className="space-y-3">
          {kind !== "SCHOOL_EVENT" ? (
            <div className="space-y-1.5">
              <label htmlFor="event-class" className="text-sm font-semibold text-ink">Class</label>
              <SelectField key={`class-${open}`} id="event-class" name="classId" label="Class" value={classId} onChange={setClassId} options={[
                { value: "", label: "Select a class" },
                ...classes.map((c) => ({ value: c.id, label: c.name })),
              ]} />
            </div>
          ) : <p className="rounded-lg bg-mint-50 px-3 py-2 text-xs font-semibold text-forest-800">Visible to everyone · admin only</p>}
          <div className="space-y-1.5">
            <label htmlFor="event-description" className="text-sm font-semibold text-ink">Description <span className="font-normal text-ink-soft">(optional)</span></label>
            <textarea id="event-description" name="description" rows={2} maxLength={2000} placeholder="Add event details" className="input-field !bg-white resize-y" />
          </div>
          </div>
          </DialogPages>
        </form>
      </dialog>
    </>
  );
}

