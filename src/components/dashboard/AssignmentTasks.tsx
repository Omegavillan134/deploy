"use client";

import Link from "next/link";
import { useEffect, useId, useState } from "react";
import Icon from "@/components/ui/Icon";
import SelectField from "@/components/ui/SelectField";
import { taskBucket, type AssignmentTask, type TaskBucket, type TaskState } from "@/lib/assignment-tasks";
import { useRememberLoadingLayout } from "./LoadingLayoutMemory";

const tabs: { value: TaskState; label: string }[] = [{ value: "assigned", label: "Assigned" }, { value: "missing", label: "Missing" }, { value: "done", label: "Done" }];
const buckets: { value: TaskBucket; label: string }[] = [{ value: "earlier", label: "Earlier" }, { value: "no-date", label: "No due date" }, { value: "this-week", label: "This week" }, { value: "next-week", label: "Next week" }, { value: "later", label: "Later" }];

export default function AssignmentTasks({ items, classes, initialNow, teacher }: {
  items: AssignmentTask[]; classes: { id: string; name: string }[]; initialNow: string; teacher: boolean;
}) {
  const prefix = useId();
  const [tab, setTab] = useState<TaskState>("assigned");
  const [classId, setClassId] = useState("");
  const [now, setNow] = useState(initialNow);
  const [collapsed, setCollapsed] = useState<Partial<Record<TaskBucket, boolean>>>({});
  useEffect(() => { const timer = window.setInterval(() => setNow(new Date().toISOString()), 60_000); return () => window.clearInterval(timer); }, []);
  const matching = items.filter(item => {
    const state = item.state === "assigned" && item.dueAt && new Date(item.dueAt) < new Date(now) && (!teacher || (item.submitted ?? 0) < (item.total ?? 0)) ? "missing" : item.state;
    return state === tab && (!classId || item.classId === classId);
  });

  return <div className="dash-page dash-screen w-full min-w-0">
    <TaskLoadingCounts items={matching} now={now} />
    <div className="flex shrink-0 flex-col items-start gap-3"><h1 className="dash-title">{teacher ? "Upcoming deadlines" : "Due soon"}</h1><Link href="/dashboard" className="btn-outline btn-sm !border-forest-700/50 !bg-mint-100 !px-4 !py-2 !font-bold hover:!bg-mint-200"><Icon name="arrow_back" className="text-base" />Back to overview</Link></div>
    <section className="card flex min-h-0 flex-1 flex-col overflow-hidden" aria-label="Assignments across classes">
      <div className="flex shrink-0 flex-col gap-3 border-b border-mint-100 p-3 sm:flex-row sm:items-center sm:justify-between sm:p-4">
        <div role="tablist" aria-label="Assignment status" className="flex min-w-0 gap-1">
          {tabs.map(({ value, label }, index) => <button key={value} type="button" role="tab" id={`${prefix}-${value}`} aria-selected={tab === value} aria-controls={`${prefix}-list`} tabIndex={tab === value ? 0 : -1}
            onClick={() => setTab(value)} onKeyDown={event => {
              if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
              event.preventDefault();
              const next = event.key === "Home" ? 0 : event.key === "End" ? 2 : (index + (event.key === "ArrowRight" ? 1 : 2)) % 3;
              setTab(tabs[next].value); document.getElementById(`${prefix}-${tabs[next].value}`)?.focus();
            }} className={`flex-1 rounded-lg px-4 py-2 text-sm font-semibold sm:flex-none ${tab === value ? "bg-forest-800 text-white" : "text-ink-soft hover:bg-mint-50"}`}>{label}</button>)}
        </div>
        <SelectField label="Filter assignments by class" value={classId} onChange={setClassId} compact className="w-full sm:w-64" options={[{ value: "", label: "All classes" }, ...classes.map(c => ({ value: c.id, label: c.name }))]} />
      </div>
      <div id={`${prefix}-list`} role="tabpanel" aria-labelledby={`${prefix}-${tab}`} tabIndex={0} className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden hide-scrollbar overscroll-contain p-3 sm:p-5">
        {buckets.filter(bucket => bucket.value !== "earlier" || matching.some(item => taskBucket(item.dueAt, new Date(now)) === "earlier")).map(bucket => {
          const tasks = matching.filter(item => taskBucket(item.dueAt, new Date(now)) === bucket.value).sort((a, b) => (a.dueAt ?? "").localeCompare(b.dueAt ?? "") || a.title.localeCompare(b.title));
          const expanded = !collapsed[bucket.value];
          return <section key={bucket.value} className="border-b border-mint-100 last:border-0">
            <h2><button type="button" aria-expanded={expanded} aria-controls={`${prefix}-${bucket.value}`} onClick={() => setCollapsed(current => ({ ...current, [bucket.value]: expanded }))} className="flex w-full items-center justify-between gap-3 rounded-lg px-2 py-4 text-left text-sm font-bold text-forest-900 hover:bg-mint-50/50"><span>{bucket.label}</span><span className="inline-flex items-center gap-3 text-xs font-medium text-ink-soft">{tasks.length}<Icon name={expanded ? "expand_less" : "expand_more"} className="text-lg" /></span></button></h2>
            <div id={`${prefix}-${bucket.value}`} hidden={!expanded}>
              {tasks.length ? <ul className="pb-3">{tasks.map(item => <li key={item.id}><Link href={`/dashboard/classes/${item.classId}/assignments/${item.id}`} className="flex min-w-0 items-start gap-3 rounded-xl px-2 py-3 hover:bg-mint-50">
                <span className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-mint-50 text-forest-800"><Icon name="assignment" className="text-lg" /></span>
                <div className="min-w-0 flex-1"><h3 className="break-words text-sm font-semibold text-ink">{item.title}</h3><p className="mt-1 break-words text-xs text-ink-soft">{item.className}</p>
                  {teacher && <p className="mt-1 text-xs text-ink-soft">{item.submitted}/{item.total} submitted · {item.graded}/{item.total} graded</p>}
                  {item.dueAt && <time dateTime={item.dueAt} className={`mt-1 block text-xs font-medium sm:hidden ${tab === "missing" ? "text-red-700" : "text-forest-800"}`}>{new Date(item.dueAt).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</time>}
                </div>
                {item.dueAt && <time dateTime={item.dueAt} className={`hidden max-w-[13rem] shrink-0 text-right text-xs font-medium sm:block ${tab === "missing" ? "text-red-700" : "text-forest-800"}`}>{new Date(item.dueAt).toLocaleString("en-PH", { timeZone: "Asia/Manila", month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" })}</time>}
              </Link></li>)}</ul> : null}
            </div>
          </section>;
        })}
        {!matching.length && <p className="py-8 text-center text-sm text-ink-soft">{tab === "missing" ? "No missing assignments." : tab === "done" ? "No completed assignments yet." : "No assigned work."}</p>}
      </div>
    </section>
  </div>;
}

function TaskLoadingCounts({ items, now }: { items: AssignmentTask[]; now: string }) {
  useRememberLoadingLayout("/dashboard/assignments", Object.fromEntries(buckets.map(bucket => [bucket.value,
    items.filter(item => taskBucket(item.dueAt, new Date(now)) === bucket.value).length,
  ])));
  return null;
}
