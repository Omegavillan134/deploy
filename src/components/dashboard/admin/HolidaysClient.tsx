"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import Icon from "@/components/ui/Icon";
import DatePicker from "@/components/ui/DatePicker";
import FormDialog from "@/components/ui/FormDialog";
import DialogPages from "@/components/ui/DialogPages";
import { calendarDateFromKey } from "@/lib/calendar-date";
import { useRememberLoadingLayout } from "../LoadingLayoutMemory";

type Holiday = { id: string; name: string; date: string; recurring: boolean };

export default function HolidaysClient({ holidays }: { holidays: Holiday[]; }) {
  useRememberLoadingLayout("/dashboard/admin/holidays", { rows: holidays.length });
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [date, setDate] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Holiday | null>(null);
  const close = () => { if (!busy) { setOpen(false); setDeleting(null); setError(null); } };

  const add = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    
    if (!date) { setError("Choose a holiday date."); return; }
    const fd = new FormData(event.currentTarget);
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/holidays", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name: String(fd.get("name") ?? "").trim(), date, recurring: fd.get("recurring") === "on" }),
      });
      if (!res.ok) { setError("Could not add the holiday. Please try again."); return; }
      setOpen(false);
      router.refresh();
    } catch { setError("Could not add the holiday. Check your connection and try again."); }
    finally { setBusy(false); }
  };

  const remove = async () => {
    if (!deleting) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/holidays", { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: deleting.id }) });
      if (!res.ok) { setError("Could not delete the holiday. Please try again."); return; }
      setDeleting(null);
      router.refresh();
    } catch { setError("Could not delete the holiday. Check your connection and try again."); }
    finally { setBusy(false); }
  };

  return (
    <div className="dash-page dash-screen w-full min-w-0">
      <div className="flex shrink-0 items-center justify-between gap-3">
        <h1 className="dash-title">Holidays</h1>
        <button type="button" className="btn-primary btn-sm shrink-0" onClick={() => { setDate(""); setError(null); setOpen(true); }}>
          <Icon name="add" className="text-lg" /> Add holiday
        </button>
      </div>
      <section aria-label="Holiday list" className="card flex min-h-0 flex-1 flex-col overflow-hidden">
        <div className="hidden shrink-0 grid-cols-[minmax(0,1fr)_12rem_8rem_3rem] items-center gap-4 border-b border-mint-100 px-5 py-3 text-xs font-bold text-ink-soft md:grid">
          <span>Holiday</span><span>Date</span><span>Repeats</span><span className="sr-only">Actions</span>
        </div>
        <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden hide-scrollbar overscroll-contain">
          {holidays.length ? <ul className="divide-y divide-mint-100">
            {holidays.map(holiday => <li key={holiday.id} className="grid grid-cols-[minmax(0,1fr)_2.75rem] items-center gap-x-3 gap-y-2 p-3 sm:px-5 sm:py-4 md:grid-cols-[minmax(0,1fr)_12rem_8rem_3rem] md:gap-4">
              <div className="flex min-w-0 items-center gap-3">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mint-50 text-forest-800"><Icon name="event" className="text-xl" /></span>
                <span className="min-w-0 break-words text-sm font-semibold text-ink">{holiday.name}</span>
              </div>
              <time dateTime={holiday.date} className="col-start-1 row-start-2 pl-12 text-xs text-ink-soft md:col-auto md:row-auto md:pl-0 md:text-sm">
                {calendarDateFromKey(holiday.date).toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric" })}
              </time>
              <span className="col-start-1 row-start-3 pl-12 text-xs font-medium text-ink-soft md:col-auto md:row-auto md:pl-0">{holiday.recurring ? "Yearly" : "Does not repeat"}</span>
              <button type="button" disabled={busy} onClick={() => { setError(null); setDeleting(holiday); }} className="col-start-2 row-span-3 row-start-1 inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-soft hover:bg-red-50 hover:text-red-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest-700 disabled:opacity-50 md:col-auto md:row-span-1 md:row-auto" aria-label={`Delete ${holiday.name}`}>
                <Icon name="delete" className="text-xl" />
              </button>
            </li>)}
          </ul> : <div className="flex h-full min-h-0 flex-col items-center justify-center gap-3 p-5 text-center">
            <Icon name="event" className="text-4xl text-forest-700" />
            <p className="text-sm font-semibold text-ink-soft">No holidays set.</p>
          </div>}
        </div>
      </section>
      <div className="contents">
      <FormDialog open={open} onClose={close} labelledBy="add-holiday-title">
        <form onSubmit={add} className="modal-surface">
          <div className="flex items-center justify-between gap-3">
            <h2 id="add-holiday-title" className="text-lg font-bold text-forest-900">Add holiday</h2>
            <button type="button" onClick={close} disabled={busy} aria-label="Close holiday form" className="rounded-lg p-1.5 text-ink-soft hover:bg-mint-50"><Icon name="close" className="text-lg" /></button>
          </div>
          <DialogPages busy={busy} submitDisabled={!date} submitLabel={busy ? "Adding…" : "Add holiday"} onCancel={close}
            messages={error && <p role="alert" className="text-sm text-red-700">{error}</p>}>
            <div className="space-y-3">
              <div className="space-y-1.5">
                <label htmlFor="holiday-name" className="text-sm font-semibold text-ink">Name</label>
                <input autoFocus id="holiday-name" name="name" required maxLength={120} placeholder="e.g. Independence Day" className="input-field" />
              </div>
              <div className="space-y-1.5">
                <label htmlFor="holiday-date" className="text-sm font-semibold text-ink">Date</label>
                <DatePicker id="holiday-date" name="date" value={date} onChange={setDate} required />
              </div>
              <label className="flex min-h-10 items-center gap-3 text-sm font-medium text-ink">
                <input name="recurring" type="checkbox" className="h-4 w-4 shrink-0 accent-forest-800" /> Repeat yearly
              </label>
            </div>
          </DialogPages>
        </form>
      </FormDialog>
      <FormDialog open={!!deleting} onClose={close} labelledBy="delete-holiday-title">
        <div className="modal-surface">
          <h2 id="delete-holiday-title" className="text-lg font-bold text-forest-900">Delete holiday?</h2>
          <p className="break-words text-sm text-ink">Remove {deleting?.name} from the calendar?</p>
          {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
          <div className="modal-actions flex items-center gap-2">
            <button type="button" onClick={remove} disabled={busy} className="btn-danger btn-sm flex-1">{busy ? "Deleting…" : "Delete"}</button>
            <button type="button" onClick={close} disabled={busy} className="btn-outline btn-sm">Cancel</button>
          </div>
        </div>
      </FormDialog>
      </div>
    </div>
  );
}
