"use client";

import { useState } from "react";
import SelectField from "@/components/ui/SelectField";
import LocalDateTime from "@/components/ui/LocalDateTime";

type Entry = { id: string; type: string; createdAt: string };
type Event = Entry & { device: string; ip: string; reason: string; detail: string | null };
type Audit = Entry & { email: string; ip: string };
const title = (value: string) => value.toLowerCase().replaceAll("_", " ");

function LogTable({ heading, entries, columns, empty }: {
  heading: string; entries: (Event | Audit)[];
  columns: { key: string; label: string; width: string }[]; empty: string;
}) {
  const [search, setSearch] = useState("");
  const [type, setType] = useState("");
  const [period, setPeriod] = useState("");
  const query = search.trim().toLowerCase();
  const filtered = entries.filter(entry => {
    const matchesSearch = Object.values(entry).some(value =>
      typeof value === "string" && (value.toLowerCase().includes(query) || title(value).includes(query)));
    const date = new Date(entry.createdAt);
    const now = new Date();
    const start = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (period && period !== "today") start.setDate(start.getDate() - (Number(period) - 1));
    return matchesSearch && (!type || entry.type === type) &&
      (!period || (date >= start && date <= now));
  });
  return <section className="security-log card min-w-0 min-h-0 flex flex-1 flex-col overflow-hidden" aria-label={heading}>
    <div className="security-log-controls shrink-0 p-3 sm:p-4 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-bold text-forest-900">{heading}</h2>
        <button type="button" className="text-xs font-semibold text-forest-800 underline disabled:opacity-40"
          disabled={!search && !type && !period}
          onClick={() => { setSearch(""); setType(""); setPeriod(""); }}>Clear filters</button>
      </div>
      <div className="security-filters grid grid-cols-2 gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,12rem)_minmax(0,10rem)]">
        <label className="col-span-2 sm:col-span-1 min-w-0 text-xs font-semibold text-ink-soft">
          <span className="security-filter-label">Search</span>
          <input type="search" value={search} onChange={e => setSearch(e.target.value)}
            aria-label={`Search ${heading.toLowerCase()}`} placeholder="Search entries…"
            className="input-field mt-1 w-full" />
        </label>
        <div className="min-w-0">
          <p className="security-filter-label mb-1 text-xs font-semibold text-ink-soft">{heading === "Recent events" ? "Event type" : "Action"}</p>
          <SelectField label={`Filter ${heading.toLowerCase()} by type`} value={type} onChange={setType}
            options={[{ value: "", label: "All types" }, ...Array.from(new Set(entries.map(e => e.type))).sort().map(value => ({ value, label: title(value) }))]} />
        </div>
        <div className="min-w-0">
          <p className="security-filter-label mb-1 text-xs font-semibold text-ink-soft">Date</p>
          <SelectField label={`Filter ${heading.toLowerCase()} by date`} value={period} onChange={setPeriod}
            options={[{ value: "", label: "All dates" }, { value: "today", label: "Today" }, { value: "7", label: "Last 7 days" }, { value: "30", label: "Last 30 days" }]} />
        </div>
      </div>
    </div>
    <div className="security-table-scroll hide-scrollbar min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain" tabIndex={0} role="region" aria-label={`${heading} table rows`}>
    <table className="responsive-table security-table text-sm">
      <caption className="sr-only">{heading}: {entries.length} entries</caption>
      <colgroup>{columns.map(c => <col key={c.key} style={{ width: c.width }} />)}</colgroup>
      <thead><tr>{columns.map(c => <th key={c.key} scope="col" className="px-4 py-3 text-left text-xs font-semibold text-ink-soft border-y border-mint-100">{c.label}</th>)}</tr></thead>
      <tbody>
        {filtered.length === 0 && <tr><td colSpan={columns.length} className="p-6 text-center text-ink-soft">{entries.length ? "No entries match your search and filters." : empty}</td></tr>}
        {filtered.map(entry => <tr key={entry.id} className="border-b border-mint-100 last:border-0 align-top hover:bg-mint-50/50">
          {columns.map(c => <td key={c.key} data-label={c.label} className="px-4 py-3 text-xs text-ink-soft">
            {c.key === "createdAt" ? <LocalDateTime value={entry.createdAt} /> :
              c.key === "type" ? <span className="font-bold text-forest-900 capitalize">{title(entry.type)}</span> :
              c.key === "reason" && "reason" in entry ? <><span>{entry.reason}</span>{entry.detail && <span className="block mt-1 text-[11px]">{entry.detail}</span>}</> :
              String((entry as unknown as Record<string, unknown>)[c.key] ?? "Not recorded")}
          </td>)}
        </tr>)}
      </tbody>
    </table>
    </div>
  </section>;
}

export default function SecurityTables({ events, audits }: { events: Event[]; audits: Audit[] }) {
  const [active, setActive] = useState("events");
  return <div className="security-logs flex flex-1 min-h-0 flex-col gap-2 overflow-hidden">
    <div role="tablist" aria-label="Security logs" className="flex shrink-0 gap-2">
      {[{ value: "events", label: "Recent events" }, { value: "audits", label: "Activity log" }].map(tab =>
        <button key={tab.value} id={`security-tab-${tab.value}`} type="button" role="tab" aria-selected={active === tab.value}
          aria-controls={`security-panel-${tab.value}`} tabIndex={active === tab.value ? 0 : -1}
          onKeyDown={e => {
            if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) {
              e.preventDefault();
              const next = e.key === "Home" ? "events" : e.key === "End" ? "audits" : active === "events" ? "audits" : "events";
              setActive(next);
              document.getElementById(`security-tab-${next}`)?.focus();
            }
          }}
          onClick={() => setActive(tab.value)}
          className={`rounded-full px-4 py-2 text-sm font-semibold ${active === tab.value ? "bg-forest-800 text-white" : "text-ink-soft hover:bg-mint-100"}`}>{tab.label}</button>)}
    </div>
    <div id="security-panel-events" role="tabpanel" aria-labelledby="security-tab-events" hidden={active !== "events"} className="security-log-panel">
    <LogTable heading="Recent events" entries={events} empty="No security events yet." columns={[
      { key: "type", label: "Type", width: "18%" }, { key: "device", label: "Device", width: "19%" },
      { key: "ip", label: "IP", width: "14%" }, { key: "reason", label: "Reason", width: "31%" },
      { key: "createdAt", label: "Time", width: "18%" },
    ]} />
    </div>
    <div id="security-panel-audits" role="tabpanel" aria-labelledby="security-tab-audits" hidden={active !== "audits"} className="security-log-panel">
    <LogTable heading="Activity log" entries={audits} empty="No activity recorded yet." columns={[
      { key: "type", label: "Action", width: "23%" }, { key: "email", label: "Email", width: "35%" },
      { key: "ip", label: "IP address", width: "22%" }, { key: "createdAt", label: "Time", width: "20%" },
    ]} />
    </div>
  </div>;
}
