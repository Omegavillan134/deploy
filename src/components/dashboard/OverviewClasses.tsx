import Link from "next/link";
import Icon from "@/components/ui/Icon";

export default function OverviewClasses({ classes }: { classes: { id: string; name: string; section: string | null; students: number; teacher?: string }[] }) {
  return <section className="card min-w-0 overflow-hidden" aria-label="My classes">
    <div className="flex items-center justify-between gap-3 border-b border-mint-100 px-4 py-3">
      <h2 className="text-base font-bold text-forest-900">My classes</h2>
      <Link href="/dashboard/classes" aria-label="View all my classes" className="inline-flex shrink-0 items-center gap-1 rounded-lg px-2 py-1 text-sm font-semibold text-forest-800 hover:bg-mint-200 hover:underline">View all <Icon name="arrow_forward" className="text-base" /></Link>
    </div>
    {classes.length ? <ul className="max-h-64 divide-y divide-mint-100 overflow-y-auto hide-scrollbar">
      {classes.slice(0, 3).map(c => <li key={c.id}><Link href={`/dashboard/classes/${c.id}`} className="flex min-w-0 items-center gap-3 px-4 py-3 hover:bg-mint-50/50">
        <span className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-mint-50 text-forest-800"><Icon name="school" className="text-xl" /></span>
        <div className="min-w-0 flex-1"><h3 className="truncate text-sm font-semibold text-ink">{c.name}</h3><p className="truncate text-xs text-ink-soft">{[c.section, c.teacher, `${c.students} students`].filter(Boolean).join(" · ")}</p></div>
        <Icon name="chevron_right" className="shrink-0 text-lg text-ink-soft" />
      </Link></li>)}
    </ul> : <p className="px-4 py-6 text-center text-sm text-ink-soft">No classes yet.</p>}
  </section>;
}
