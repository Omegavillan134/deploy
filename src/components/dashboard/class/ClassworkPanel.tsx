"use client";

import { useId, useState, type ReactNode } from "react";

export default function ClassworkPanel({ assignments, materials, createAssignment, createMaterial }: { assignments: ReactNode; materials: ReactNode; createAssignment?: ReactNode; createMaterial?: ReactNode }) {
  const [active, setActive] = useState("assignments");
  const id = useId();
  return <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden">
    <div className="flex shrink-0 items-center justify-between gap-2" aria-label="Classwork controls">
      <div role="tablist" aria-label="Classwork sections" className="flex min-w-0 flex-1 max-w-[22rem] rounded-lg border border-mint-200 p-0.5">
        {(["assignments", "materials"] as const).map((name, index) => <button key={name} type="button" role="tab" id={`${id}-${name}-tab`}
          aria-selected={active === name} aria-controls={`${id}-${name}`} tabIndex={active === name ? 0 : -1}
          onClick={() => setActive(name)} onKeyDown={event => {
            if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
              event.preventDefault();
              const next = event.key === "Home" ? "assignments" : event.key === "End" ? "materials" : index === 0 ? "materials" : "assignments";
              setActive(next); document.getElementById(`${id}-${next}-tab`)?.focus();
            }
          }} className={`min-w-0 flex-1 whitespace-nowrap rounded-md px-1 py-2 text-[11px] font-semibold sm:px-5 sm:text-sm ${active === name ? "bg-forest-800 text-white" : "text-ink-soft hover:bg-mint-50"}`}>
          {name === "assignments" ? "Assignments" : "Materials"}
        </button>)}
      </div>
      <div className="ml-auto shrink-0">{active === "assignments" ? createAssignment : createMaterial}</div>
    </div>
    <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden">
      {([['assignments', assignments], ['materials', materials]] as const).map(([name, content]) => <div key={name}
        id={`${id}-${name}`} role="tabpanel" aria-labelledby={`${id}-${name}-tab`} hidden={active !== name}
        className={`${active === name ? "flex" : "hidden"} min-h-0 min-w-0 flex-col overflow-hidden`}>
        {content}
      </div>)}
    </div>
  </div>;
}
