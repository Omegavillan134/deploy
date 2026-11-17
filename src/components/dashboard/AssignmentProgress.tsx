"use client";

import { useState } from "react";
import { assignmentProgress, searchStudents, type RosterStudent } from "@/lib/assignment-progress";
import Icon from "@/components/ui/Icon";

export default function AssignmentProgress({ students, submissions, overdue }: { students: RosterStudent[]; submissions: { studentId: string; status: string; grade: number | null }[]; overdue: boolean }) {
  const progress = assignmentProgress(students, submissions);
  const [filter, setFilter] = useState<"missing" | "submitted" | "graded">("missing");
  const [query, setQuery] = useState("");
  const rows = searchStudents(progress[filter], query);
  const label = filter === "missing" ? overdue ? "Missing after due date" : "Not submitted" : filter === "graded" ? "Graded" : "Submitted";
  return <aside className="card order-2 flex h-[22rem] min-h-0 shrink-0 flex-col overflow-hidden p-4 sm:p-5 lg:h-full" aria-label="Assignment progress">
    <h2 className="shrink-0 font-bold text-forest-900">Assignment progress</h2>
    <div className="mt-4 grid shrink-0 grid-cols-3 gap-2" aria-label="Submission totals">
      {([{ key: "submitted", label: "Submitted" }, { key: "graded", label: "Graded" }, { key: "missing", label: "Not submitted" }] as const).map(item => <button key={item.key} type="button" aria-pressed={filter === item.key} onClick={() => { setFilter(item.key); setQuery(""); }}
        className={`rounded-xl border p-2 text-center ${filter === item.key ? "border-forest-700 bg-mint-100" : "border-mint-100 hover:bg-mint-50"}`}>
        <span className="block text-lg font-extrabold text-forest-900">{progress[item.key].length}<span className="text-xs font-medium text-ink-soft"> / {progress.total}</span></span>
        <span className="block text-[10px] font-semibold text-ink-soft">{item.label}</span>
      </button>)}
    </div>
    <div className="my-4 shrink-0 border-t border-mint-100" />
    <div className="flex shrink-0 items-center gap-2"><Icon name={filter === "missing" && overdue ? "schedule" : "group"} className={filter === "missing" && overdue ? "text-red-700" : "text-forest-800"} /><h3 className="text-sm font-bold text-ink">{label}</h3></div>
    <input type="search" aria-label="Search assignment students" placeholder="Search students" value={query} onChange={event => setQuery(event.target.value)} className="input-field mt-3 shrink-0 !py-2 !text-xs" />
    <ul className="dash-scroll hide-scrollbar mt-3 min-h-0 flex-1 divide-y divide-mint-50" aria-label={label} tabIndex={0}>
      {rows.map(student => <li key={student.id} className="py-3">
        <p className="text-sm font-semibold text-ink">{student.firstName} {student.lastName}</p><p className="text-xs text-ink-soft">{student.email}</p>
        {filter === "missing" && <span className={`mt-1 inline-flex rounded-md px-2 py-0.5 text-[10px] font-bold ${overdue ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800"}`}>{overdue ? "Overdue" : "Not submitted"}{"draft" in student && student.draft ? " · Draft only" : ""}</span>}
      </li>)}
      {!rows.length && <li className="py-6 text-center text-sm text-ink-soft">{query ? "No students found." : filter === "missing" ? "Everyone has submitted." : filter === "graded" ? "No graded work yet." : "No submissions yet."}</li>}
    </ul>
  </aside>;
}
