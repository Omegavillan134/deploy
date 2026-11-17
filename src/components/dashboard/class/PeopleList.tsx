"use client";

import { useId, useState } from "react";
import MembershipAction from "./MembershipAction";
import Icon from "@/components/ui/Icon";
import { searchStudents, type RosterStudent } from "@/lib/assignment-progress";

export default function PeopleList({ students, classId, currentUserId, teacher }: { students: RosterStudent[]; classId: string; currentUserId: string; teacher: boolean; }) {
  const [query, setQuery] = useState("");
  const id = useId();
  const visible = searchStudents(students, query);
  return <section className="card p-4 sm:p-6">
    <div className="sticky top-0 z-10 space-y-3 bg-white pb-3">
      <h2 className="font-bold text-forest-900">Students · {students.length}</h2>
      {teacher && <div className="relative">
        <label htmlFor={id} className="sr-only">Search students by name or email</label>
        <Icon name="search" className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft" />
        <input id={id} type="search" placeholder="Search students" value={query} onChange={event => setQuery(event.target.value)} className="input-field !pl-10 !py-2" />
      </div>}
    </div>
    <ul className="divide-y divide-mint-50" aria-label="Students">
      {visible.map(student => <li key={student.id} className="flex items-center gap-3 py-3">
        <span className="inline-flex shrink-0 items-center justify-center w-9 h-9 rounded-full bg-mint-100 text-forest-800 font-bold text-xs">{student.firstName[0]}{student.lastName[0]}</span>
        <div className="min-w-0 flex-1"><p className="text-sm font-semibold text-ink">{student.firstName} {student.lastName}</p><p className="text-xs text-ink-soft">{student.email}</p></div>
        {teacher ? <MembershipAction classId={classId} student={{ id: student.id, name: `${student.firstName} ${student.lastName}` }}  /> : student.id === currentUserId && <MembershipAction classId={classId}  />}
      </li>)}
    </ul>
    {!visible.length && <p className="py-8 text-center text-sm text-ink-soft">{query ? "No students found." : "No students yet."}</p>}
  </section>;
}
