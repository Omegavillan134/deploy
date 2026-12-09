"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import SelectField from "@/components/ui/SelectField";
import Icon from "@/components/ui/Icon";
import { Skeleton } from "@/components/ui/Skeleton";
import type { GradePage } from "@/lib/grade-types";

export default function GradesPanel({ initial, classes, compact = false, initialClassId = "" }: { initial: GradePage; classes: { id: string; name: string }[]; compact?: boolean; initialClassId?: string }) {
  const [page, setPage] = useState(initial);
  const [classId, setClassId] = useState(initialClassId);
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);
  useEffect(() => () => request.current?.abort(), []);
  const load = async (selected: string, append = false) => {
    request.current?.abort();
    const controller = new AbortController(); request.current = controller;
    setBusy(true); setLoadingMore(append); setError("");
    if (!append) setPage({ items: [], nextCursor: null });
    const query = new URLSearchParams({ limit: compact ? "2" : "25" });
    if (selected) query.set("classId", selected);
    if (append && page.nextCursor) query.set("cursor", page.nextCursor);
    try {
      const response = await fetch(`/api/grades?${query}`, { signal: controller.signal, cache: "no-store" });
      if (!response.ok) throw new Error("Could not load your grades. Please try again.");
      const data = await response.json() as GradePage;
      if (!controller.signal.aborted) setPage(current => ({ ...data, items: append ? [...current.items, ...data.items] : data.items }));
    } catch { if (!controller.signal.aborted) setError("Could not load your grades. Please try again."); }
    finally { if (!controller.signal.aborted) { setBusy(false); setLoadingMore(false); } }
  };
  return <section className={`card min-w-0 ${compact ? "flex h-64 min-h-0 flex-col overflow-hidden p-5" : "flex min-h-0 flex-1 flex-col overflow-hidden"}`} aria-label={compact ? "Recent grades" : "All grades"}>
    <div className={compact ? "shrink-0 space-y-3" : "shrink-0 border-b border-mint-100 p-3 sm:p-4"}>
      {compact && <div className="flex items-center justify-between gap-3"><h2 className="flex items-center gap-2 text-lg font-bold text-forest-900"><Icon name="grading" className="text-forest-700" />Recent grades</h2><Link href={classId ? `/dashboard/grades?classId=${encodeURIComponent(classId)}` : "/dashboard/grades"} aria-label="View all grades" className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-forest-800 hover:bg-mint-200 hover:underline">View all<Icon name="arrow_forward" className="text-base" /></Link></div>}
      {!compact && <SelectField label="Filter grades by class" value={classId} onChange={value => { setClassId(value); void load(value); }} disabled={busy} compact className="w-full sm:max-w-sm" options={[{ value: "", label: "All classes" }, ...classes.map(value => ({ value: value.id, label: value.name }))]} />}
    </div>
    {error && <p role="alert" className="m-3 rounded-lg bg-red-50 p-3 text-sm text-red-700">{error} <button type="button" className="underline" onClick={() => void load(classId, loadingMore)}>Try again</button></p>}
    <div className={compact ? "flex min-h-0 flex-1 flex-col overflow-y-auto overflow-x-hidden hide-scrollbar overscroll-contain" : "min-h-0 flex-1 overflow-y-auto overflow-x-hidden hide-scrollbar overscroll-contain p-3 sm:p-4"} aria-busy={busy}>
      {busy && !loadingMore ? <div aria-label="Loading grades" className="space-y-3">{Array.from({ length: compact ? 2 : 3 }, (_, index) => <Skeleton key={index} className="h-20 w-full" />)}</div> : page.items.length ? <ul className={compact ? "mt-3 space-y-2" : "space-y-2"}>{page.items.slice(0, compact ? 2 : undefined).map(grade => <li key={grade.id}><Link href={`/dashboard/classes/${grade.classId}/assignments/${grade.assignmentId}`} className="flex min-w-0 items-center justify-between gap-3 rounded-xl border border-mint-100 p-3.5 hover:bg-mint-50"><div className="min-w-0"><h3 className="break-words text-sm font-semibold text-ink">{grade.title}</h3><p className="mt-1 break-words text-xs text-ink-soft">{grade.className}</p></div><span className="shrink-0 rounded-lg bg-mint-100 px-3 py-1.5 text-base font-bold text-forest-800">{grade.grade}<span className="text-xs"> / {grade.points}</span></span></Link></li>)}</ul> : !error && <p className={compact ? "flex flex-1 items-center justify-center py-6 text-center text-sm text-ink-soft" : "py-6 text-center text-sm text-ink-soft"}>{classId ? "No grades posted for this class." : "No grades posted yet."}</p>}
      {loadingMore && <Skeleton className="mt-3 h-20 w-full" />}
      {!compact && page.nextCursor && !busy && <button type="button" className="btn-outline btn-sm mt-4 w-full" onClick={() => void load(classId, true)}>Load more grades</button>}
    </div>
  </section>;
}


