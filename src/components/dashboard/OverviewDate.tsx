"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { schoolDateKey } from "@/lib/calendar-date";

export default function OverviewDate({ initialDate }: { initialDate: string }) {
  const [today, setToday] = useState(initialDate);
  useEffect(() => {
    const update = () => setToday(schoolDateKey());
    update();
    const timer = window.setInterval(update, 30_000);
    window.addEventListener("focus", update);
    document.addEventListener("visibilitychange", update);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", update);
      document.removeEventListener("visibilitychange", update);
    };
  }, []);
  const date = new Date(`${today}T12:00:00+08:00`);
  const format = (options: Intl.DateTimeFormatOptions) => date.toLocaleDateString("en-PH", { ...options, timeZone: "Asia/Manila" });
  const fullDate = format({ weekday: "long", month: "long", day: "numeric", year: "numeric" });

  return <Link href="/dashboard/calendar" aria-label={`Open calendar, ${fullDate}`} className="inline-flex shrink-0 rounded-xl border border-mint-100 bg-white p-2 pr-3 text-ink hover:border-forest-700/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-700">
    <time dateTime={today} className="flex items-center gap-3">
      <span aria-hidden="true" className="flex w-12 shrink-0 flex-col overflow-hidden rounded-lg border border-mint-100 text-center">
        <span className="bg-forest-800 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">{format({ month: "short" })}</span>
        <span className="bg-mint-50 py-0.5 text-xl font-bold leading-tight text-forest-900">{format({ day: "numeric" })}</span>
      </span>
      <span className="text-left">
        <span className="block text-sm font-bold text-forest-900">{format({ weekday: "long" })}</span>
        <span className="block text-xs text-ink-soft">{format({ month: "long", year: "numeric" })}</span>
      </span>
    </time>
  </Link>;
}
