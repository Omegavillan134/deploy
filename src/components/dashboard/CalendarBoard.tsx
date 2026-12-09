"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Icon from "@/components/ui/Icon";
import SelectField from "@/components/ui/SelectField";
import { calendarDateFromKey, isRecurringHoliday, schoolDateKey } from "@/lib/calendar-date";
import { clockMinutes, sortCalendarItems } from "@/lib/calendar-order";
import { useRememberLoadingLayout } from "./LoadingLayoutMemory";

export type CalItem = {
  id: string;
  dateKey: string;
  timeLabel?: string;
  startMinutes?: number;
  allDay?: boolean;
  kind:
    | "ASSIGNMENT"
    | "EXAM"
    | "ACTIVITY"
    | "PRESENTATION"
    | "CLASS_SESSION"
    | "SCHOOL_EVENT"
    | "HOLIDAY";
  label: string;
  title: string;
  detail?: string;
  color: string;
  href?: string;
  classId?: string;
  className?: string;
};

 
const KIND_LABEL: Record<string, string> = {
  ASSIGNMENT: "Assignment",
  EXAM: "Exam",
  ACTIVITY: "Activity",
  PRESENTATION: "Presentation",
  CLASS_SESSION: "Class session",
  SCHOOL_EVENT: "School event",
  HOLIDAY: "Holiday / suspension",
};

 
const KIND_STYLE: Record<string, { bg: string; text: string; border: string }> = {
  ASSIGNMENT: { bg: "bg-forest-800", text: "text-white", border: "border-forest-900" },
  EXAM: { bg: "bg-indigo-700", text: "text-white", border: "border-indigo-900" },
  ACTIVITY: { bg: "bg-sky-100", text: "text-sky-900", border: "border-sky-300" },
  PRESENTATION: { bg: "bg-violet-100", text: "text-violet-900", border: "border-violet-300" },
  CLASS_SESSION: { bg: "bg-mint-100", text: "text-forest-900", border: "border-mint-300" },
  SCHOOL_EVENT: { bg: "bg-rose-100", text: "text-rose-900", border: "border-rose-300" },
  HOLIDAY: { bg: "bg-amber-100", text: "text-amber-900", border: "border-amber-300" },
};

function startOfWeekSunday(d: Date) {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  x.setDate(x.getDate() - x.getDay());
  return x;
}

function dateKeyFromDate(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export default function CalendarBoard({
  items,
  initialTodayKey,
  classes = [],
  recurringHolidays = [],
  meetings = [],
}: {
  items: CalItem[];
  initialTodayKey: string;
  classes?: { id: string; name: string }[];
  recurringHolidays?: { id: string; name: string; month: number; day: number }[];
  meetings?: {
    id: string;
    classId: string;
    className: string;
    dayOfWeek: number;
    startTime: string;
    endTime: string;
    recurring: boolean;
    startsOn: string | null;
    endsOn: string | null;
  }[];
}) {
  const [todayKey, setTodayKey] = useState(initialTodayKey);
  const [cursor, setCursor] = useState(() =>
    startOfWeekSunday(calendarDateFromKey(initialTodayKey))
  );
  const [selectedKey, setSelectedKey] = useState(() => todayKey);
  const [classFilter, setClassFilter] = useState<string>("ALL");
  const [mobileDetailOpen, setMobileDetailOpen] = useState(false);
  const [sheetExpanded, setSheetExpanded] = useState(false);
  const sheetExpandedRef = useRef(false);
  const dragStartY = useRef<number | null>(null);
  const dragDelta = useRef(0);
  const [dragOffset, setDragOffset] = useState(0);
  const listScrollRef = useRef<HTMLDivElement>(null);
  const draggingRef = useRef(false);
  const agendaRef = useRef<HTMLDivElement>(null);
  const todayRowRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const refreshToday = () => {
      const key = schoolDateKey();
      if (key !== todayKey) {
        setTodayKey(key);
        setSelectedKey(key);
        setCursor(startOfWeekSunday(calendarDateFromKey(key)));
      }
    };
    refreshToday();
    const timer = window.setInterval(refreshToday, 60_000);
    window.addEventListener("focus", refreshToday);
    document.addEventListener("visibilitychange", refreshToday);
    return () => {
      window.clearInterval(timer);
      window.removeEventListener("focus", refreshToday);
      document.removeEventListener("visibilitychange", refreshToday);
    };
  }, [todayKey]);

  useEffect(() => {
    const agenda = agendaRef.current;
    if (!agenda) return;
    const revealToday = () => {
      const row = todayRowRef.current;
      if (!row || agenda.clientHeight === 0) return;
      agenda.scrollTop += row.getBoundingClientRect().top - agenda.getBoundingClientRect().top;
    };
    revealToday();
    const observer = new ResizeObserver(revealToday);
    observer.observe(agenda);
    return () => observer.disconnect();
  }, [cursor, todayKey]);

  const setExpanded = (v: boolean) => {
    sheetExpandedRef.current = v;
    setSheetExpanded(v);
  };

  const closeMobileSheet = useCallback(() => {
    setMobileDetailOpen(false);
    sheetExpandedRef.current = false;
    setSheetExpanded(false);
    setDragOffset(0);
    dragStartY.current = null;
    dragDelta.current = 0;
    draggingRef.current = false;
  }, []);

  useEffect(() => {
    if (!mobileDetailOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") closeMobileSheet();
    };
    document.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = "";
    };
  }, [mobileDetailOpen, closeMobileSheet]);

  const days = useMemo(() => {
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(cursor);
      d.setDate(cursor.getDate() + i);
      return d;
    });
  }, [cursor]);

  const recurringItems = useMemo(() => {
    const list: CalItem[] = [];
    for (const day of days) {
      for (const holiday of recurringHolidays) {
        if (!isRecurringHoliday(day, holiday.month, holiday.day)) continue;
        const key = dateKeyFromDate(day);
        list.push({
          id: `hol-${holiday.id}-${key}`,
          dateKey: key,
          kind: "HOLIDAY",
          allDay: true,
          label: holiday.name,
          title: holiday.name,
          detail: "Recurring holiday / suspension",
          color: "#8E24AA",
        });
      }
    }
    return list;
  }, [days, recurringHolidays]);

  const filteredItems = useMemo(() => {
    const meetingItems: CalItem[] = [];
    for (const day of days) {
      const key = dateKeyFromDate(day);
      for (const meeting of meetings) {
        const occurs = meeting.recurring
          ? day.getDay() === meeting.dayOfWeek &&
            (!meeting.startsOn || key >= meeting.startsOn) &&
            (!meeting.endsOn || key <= meeting.endsOn)
          : !!meeting.startsOn && key === meeting.startsOn;
        if (!occurs) continue;
        meetingItems.push({
          id: `mtg-${meeting.id}-${key}`,
          dateKey: key,
          timeLabel: `${meeting.startTime}–${meeting.endTime}`,
          startMinutes: clockMinutes(meeting.startTime) ?? undefined,
          kind: "CLASS_SESSION",
          label: meeting.className,
          title: meeting.className,
          detail: `Class session · ${meeting.startTime}–${meeting.endTime}`,
          color: "#43A047",
          href: `/dashboard/classes/${meeting.classId}`,
          classId: meeting.classId,
          className: meeting.className,
        });
      }
    }
    const source = meetingItems.length ? [...items, ...recurringItems, ...meetingItems] : [...items, ...recurringItems];
    if (classFilter === "ALL") return source;
    return source.filter(
      (it) =>
        it.kind === "HOLIDAY" ||
        it.classId === classFilter ||
        (it.detail &&
          classes.find((c) => c.id === classFilter)?.name &&
          it.detail.includes(classes.find((c) => c.id === classFilter)!.name))
    );
  }, [items, recurringItems, meetings, days, classFilter, classes]);

  const byKey = useMemo(() => {
    const map = new Map<string, CalItem[]>();
    for (const it of filteredItems) {
      const list = map.get(it.dateKey) ?? [];
      const n = (s: string) =>
        s
          .toLowerCase()
          .replace(/^due:\s*/i, "")
          .replace(/^assignment:\s*/i, "")
          .trim();
      const dup = list.some((x) => x.kind === it.kind && n(x.title) === n(it.title));
      if (!dup) list.push(it);
      map.set(it.dateKey, list);
    }
    for (const [key, list] of map) map.set(key, sortCalendarItems(list));
    return map;
  }, [filteredItems]);

  const selectedItems = byKey.get(selectedKey) ?? [];
  useRememberLoadingLayout("/dashboard/calendar", { days: 7, selected: selectedItems.length,
    ...Object.fromEntries(days.map((day, index) => [`day${index}`, (byKey.get(dateKeyFromDate(day)) ?? []).length])),
  });
  const selectedDate = (() => {
    const [y, m, d] = selectedKey.split("-").map(Number);
    return new Date(y, m - 1, d);
  })();

  const rangeLabel = (() => {
    const a = days[0];
    const b = days[6];
    return new Intl.DateTimeFormat("en-PH", { month: "short", day: "numeric", year: "numeric" }).formatRange(a, b);
  })();

  const selectDay = (key: string, mobileOpen = false) => {
    setSelectedKey(key);
    if (mobileOpen) {
      setExpanded(true);
      setDragOffset(0);
      setMobileDetailOpen(true);
    }
  };

  const chip = (c: CalItem, compact = false) => {
    const st = KIND_STYLE[c.kind] ?? KIND_STYLE.EVENT;
    return (
      <div
        key={c.id}
        className={`rounded-lg border px-2.5 py-2 text-xs font-semibold leading-snug ${st.bg} ${st.text} ${st.border} ${
          compact ? "max-w-full" : ""
        }`}
        title={`${KIND_LABEL[c.kind]}: ${c.title}`}
      >
        <span className="block truncate font-bold text-[10px]">
          {c.kind === "HOLIDAY" ? "Holiday" : c.kind === "SCHOOL_EVENT" ? "School event" : KIND_LABEL[c.kind]}
        </span>
        <span className="block truncate" title={c.title}>{c.title}</span>
        {c.timeLabel && (
          <span className="block font-medium text-[11px] mt-1">{c.timeLabel}</span>
        )}
      </div>
    );
  };

  const detailCards = (list: CalItem[]) =>
    list.length === 0 ? (
      <p className="text-sm text-ink-soft py-6 text-center">Nothing on this day.</p>
    ) : (
      list.map((c) => {
        const st = KIND_STYLE[c.kind] ?? KIND_STYLE.EVENT;
        return (
          <div
            key={c.id}
            className={`rounded-2xl border p-3.5 ${st.border} bg-white`}
            style={{ boxShadow: "0 1px 0 rgba(27,94,32,0.06)" }}
          >
            <span
              className={`inline-block rounded-full px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide ${st.bg} ${st.text}`}
            >
              {KIND_LABEL[c.kind]}
            </span>
            <p className="text-base font-bold text-forest-900 mt-2">{c.title}</p>
            {c.timeLabel && (
              <p className="text-sm text-ink-soft mt-1 flex items-center gap-1">
                <Icon name="schedule" className="text-base text-forest-700" /> {c.timeLabel}
              </p>
            )}
            {c.detail && <p className="text-sm text-ink-soft mt-1">{c.detail}</p>}
            {c.href && (
              <Link
                href={c.href}
                onClick={closeMobileSheet}
                className="btn-outline btn-sm mt-3 !px-3 !py-2"
              >
                View →
              </Link>
            )}
          </div>
        );
      })
    );

  const toolbar = (
    <div className="calendar-toolbar flex flex-col gap-3 p-3 sm:p-4 border-b border-mint-100 shrink-0 bg-gradient-to-b from-mint-50/80 to-white">
      {classes.length > 0 && (
        <SelectField label="Filter by class" value={classFilter} onChange={setClassFilter} compact
          options={[{ value: "ALL", label: "All classes" }, ...classes.map((c) => ({ value: c.id, label: c.name }))]} />
      )}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="order-first w-full sm:order-none sm:w-auto text-sm sm:text-base font-extrabold text-forest-900 text-center sm:flex-1 tracking-tight" aria-live="polite">{rangeLabel}</p>
        <div className="flex w-full sm:w-auto items-center gap-2">
        <button
          type="button"
          onClick={() => {
            const n = new Date(cursor);
            n.setDate(n.getDate() - 7);
            setCursor(n);
            const selected = calendarDateFromKey(selectedKey);
            selected.setDate(selected.getDate() - 7);
            setSelectedKey(dateKeyFromDate(selected));
          }}
          className="btn-outline btn-sm flex-1 sm:flex-none whitespace-nowrap !min-h-10 !gap-1 !px-2 sm:!px-3 !py-2"
          aria-label="Previous week"
        >
          <Icon name="chevron_left" className="text-xl" />
          <span className="text-xs font-bold">Previous</span>
        </button>
        <button
          type="button"
          onClick={() => {
            const n = new Date(cursor);
            n.setDate(n.getDate() + 7);
            setCursor(n);
            const selected = calendarDateFromKey(selectedKey);
            selected.setDate(selected.getDate() + 7);
            setSelectedKey(dateKeyFromDate(selected));
          }}
          className="btn-outline btn-sm flex-1 sm:flex-none whitespace-nowrap !min-h-10 !gap-1 !px-2 sm:!px-3 !py-2"
          aria-label="Next week"
        >
          <span className="text-xs font-bold">Next</span><Icon name="chevron_right" className="text-xl" />
        </button>
        <button
          type="button"
          onClick={() => {
            const key = schoolDateKey();
            setTodayKey(key);
            setCursor(startOfWeekSunday(calendarDateFromKey(key)));
            setSelectedKey(key);
          }}
          className="btn-primary btn-sm flex-1 sm:flex-none whitespace-nowrap !min-h-10 !px-3 sm:!px-4 !py-2 !text-xs"
        >
          Today
        </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-1 flex-col lg:flex-row gap-3 w-full min-w-0 min-h-0 h-full">
      { }
      <div className="card flex flex-col border border-mint-100 shadow-card w-full lg:hidden overflow-hidden min-h-0 flex-1 bg-white">
        {toolbar}
        <div ref={agendaRef} className="flex-1 overflow-y-auto overflow-x-hidden hide-scrollbar min-h-0 bg-mint-50/30">
          {days.map((d) => {
            const key = dateKeyFromDate(d);
            const isToday = key === todayKey;
            const dayItems = byKey.get(key) ?? [];
            const first = dayItems[0];
            const extra = dayItems.length > 1 ? dayItems.length - 1 : 0;
            const weekday = d.toLocaleDateString(undefined, { weekday: "short" });
            return (
              <button
                key={key}
                ref={isToday ? todayRowRef : undefined}
                type="button"
                aria-current={isToday ? "date" : undefined}
                onClick={() => selectDay(key, true)}
                aria-label={d.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                className={`w-full text-left px-4 h-[7rem] shrink-0 overflow-hidden transition-colors border-b border-mint-100 ${
                  isToday ? "bg-mint-100/60" : "bg-white/90"
                }`}
              >
                <div className="flex items-start gap-3 h-full py-3">
                  <div className="w-12 shrink-0 text-left">
                    <p className="text-xs font-bold uppercase tracking-wider text-forest-800">
                      {weekday}
                    </p>
                    <p
                      className={`mt-1 text-[1.65rem] font-extrabold leading-none tabular-nums ${
                        isToday
                          ? "inline-flex h-11 w-11 items-center justify-center rounded-lg bg-forest-800 text-white text-xl"
                          : "text-forest-900"
                      }`}
                    >
                      {d.getDate()}
                    </p>
                  </div>
                  <div className="flex-1 min-w-0 flex flex-col justify-start gap-1 pt-0.5 overflow-hidden">
                    {first && chip(first, true)}
                    {extra > 0 && (
                      <p className="text-xs font-bold text-forest-800 pl-0.5">+{extra} more</p>
                    )}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      { }
      <div className="card hidden lg:flex flex-1 min-w-0 min-h-0 h-full overflow-hidden flex-col border border-mint-100 shadow-card bg-white">
        {toolbar}
        <div className="grid grid-cols-7 border-b border-mint-100 bg-mint-50/50 text-center text-sm font-bold text-forest-800 shrink-0">
          {["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"].map((label, i) => {
            const day = days[i];
            const key = dateKeyFromDate(day);
            const isToday = key === todayKey;
            const isSel = key === selectedKey;
            return (
              <button
                key={label}
                type="button"
                aria-current={isToday ? "date" : undefined}
                aria-label={day.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}
                aria-pressed={isSel}
                onClick={() => selectDay(key)}
                className={`py-2.5 border-r border-mint-100 last:border-r-0 ${
                  isSel ? "bg-white" : ""
                }`}
              >
                <span className="block uppercase tracking-widest text-xs">{label}</span>
                <span
                  className={`inline-flex mt-1 h-11 w-11 items-center justify-center rounded-lg text-xl font-extrabold ${
                    isToday
                      ? "bg-forest-800 text-white"
                      : isSel
                        ? "bg-mint-100 text-forest-900"
                        : "text-forest-900"
                  }`}
                >
                  {day.getDate()}
                </span>
              </button>
            );
          })}
        </div>
        <div className="relative flex-1 min-h-0 bg-white">
          <div className="absolute inset-0 grid grid-cols-7 grid-rows-1">
            {days.map((d) => {
              const key = dateKeyFromDate(d);
              const isToday = key === todayKey;
              const isSel = key === selectedKey;
              const dayItems = byKey.get(key) ?? [];
              return (
                <button
                  key={key}
                  type="button"
                  aria-label={`Events for ${d.toLocaleDateString("en-PH", { weekday: "long", month: "long", day: "numeric", year: "numeric" })}`}
                  onClick={() => selectDay(key)}
                  className={`h-full w-full text-left border-r border-mint-50 last:border-r-0 p-1.5 overflow-y-auto hide-scrollbar transition-colors flex flex-col justify-start box-border ${
                    isSel ? "bg-mint-50 ring-2 ring-inset ring-forest-700/40" : "hover:bg-mint-50/40"
                  } ${isToday && !isSel ? "bg-mint-50/30" : ""}`}
                >
                  <div className="space-y-1 w-full">{dayItems.map((c) => chip(c))}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      { }
      <aside className="card hidden lg:flex w-full lg:w-[15rem] xl:w-[18rem] shrink-0 flex-col min-h-0 h-full overflow-hidden border border-mint-100 shadow-card bg-white">
        <div className="px-4 py-3 border-b border-mint-100 shrink-0 bg-gradient-to-b from-mint-50/80 to-white">
          <h2 className="text-lg font-extrabold text-forest-900 mt-0.5 leading-snug">
            {selectedDate.toLocaleDateString(undefined, {
              weekday: "long",
              month: "long",
              day: "numeric",
              year: "numeric",
            })}
          </h2>
        </div>
        <div className="flex-1 overflow-y-auto hide-scrollbar p-4 space-y-3">
          {detailCards(selectedItems)}
        </div>
      </aside>

      { }
      {mobileDetailOpen && (
        <div className="fixed inset-0 z-[60] flex items-end justify-center lg:hidden">
          <div
            className="absolute inset-0 bg-forest-900/25 backdrop-blur-[2px]"
            onClick={closeMobileSheet}
            aria-hidden
          />
          <div
            role="dialog"
            aria-modal="true"
            className={`relative w-full rounded-t-3xl shadow-float overflow-hidden flex flex-col bg-white border-t border-mint-100 ${
              sheetExpanded ? "h-[min(28rem,70vh)]" : "h-[13.5rem]"
            }`}
            style={{
              transform: dragOffset > 0 ? `translateY(${dragOffset}px)` : undefined,
              transition: draggingRef.current
                ? "none"
                : "height 0.2s ease-out, transform 0.2s ease-out",
            }}
          >
            <div
              className="shrink-0 touch-none select-none"
              onTouchStart={(e) => {
                draggingRef.current = true;
                dragStartY.current = e.touches[0].clientY;
                dragDelta.current = 0;
                setDragOffset(0);
              }}
              onTouchMove={(e) => {
                if (dragStartY.current == null) return;
                const dy = e.touches[0].clientY - dragStartY.current;
                dragDelta.current = dy;
                if (dy > 0) setDragOffset(dy);
                else {
                  setDragOffset(0);
                  if (dy < -20 && !sheetExpandedRef.current) {
                    setExpanded(true);
                    dragStartY.current = e.touches[0].clientY;
                    dragDelta.current = 0;
                  }
                }
              }}
              onTouchEnd={() => {
                const dy = dragDelta.current;
                dragStartY.current = null;
                draggingRef.current = false;
                if (dy > 70) {
                  closeMobileSheet();
                  return;
                }
                if (dy < -30) setExpanded(true);
                else if (dy > 35 && sheetExpandedRef.current) setExpanded(false);
                setDragOffset(0);
                dragDelta.current = 0;
              }}
            >
              <div className="flex flex-col items-center pt-3 pb-2">
                <div className="h-1.5 w-10 rounded-full bg-mint-200" />
              </div>
              <div className="px-4 pb-3 border-b border-mint-100 flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-base font-extrabold text-forest-900 mt-0.5 leading-snug">
                    {selectedDate.toLocaleDateString(undefined, {
                      weekday: "long",
                      month: "long",
                      day: "numeric",
                      year: "numeric",
                    })}
                  </h2>
                </div>
                <button
                  type="button"
                  onClick={closeMobileSheet}
                  className="btn-outline !min-h-10 !min-w-10 !p-2"
                  aria-label="Close"
                >
                  <Icon name="close" className="text-lg" />
                </button>
              </div>
            </div>
            <div
              ref={listScrollRef}
              className={`flex-1 min-h-0 p-4 space-y-3 ${
                sheetExpanded ? "overflow-y-auto hide-scrollbar" : "overflow-hidden"
              }`}
              onTouchStart={(e) => {
                const el = listScrollRef.current;
                if (!el || el.scrollTop <= 0) {
                  draggingRef.current = true;
                  dragStartY.current = e.touches[0].clientY;
                  dragDelta.current = 0;
                } else {
                  dragStartY.current = null;
                  draggingRef.current = false;
                }
              }}
              onTouchMove={(e) => {
                if (dragStartY.current == null) return;
                const dy = e.touches[0].clientY - dragStartY.current;
                if (dy > 0 && (listScrollRef.current?.scrollTop ?? 0) <= 0) {
                  dragDelta.current = dy;
                  setDragOffset(dy);
                } else if (dy < -20 && !sheetExpandedRef.current) {
                  setExpanded(true);
                  dragStartY.current = e.touches[0].clientY;
                  dragDelta.current = 0;
                  setDragOffset(0);
                } else if (dy < 0) {
                  dragStartY.current = null;
                  draggingRef.current = false;
                  setDragOffset(0);
                }
              }}
              onTouchEnd={() => {
                if (dragStartY.current == null) {
                  dragDelta.current = 0;
                  draggingRef.current = false;
                  return;
                }
                const dy = dragDelta.current;
                dragStartY.current = null;
                draggingRef.current = false;
                if (dy > 70) {
                  closeMobileSheet();
                  return;
                }
                if (dy < -30) setExpanded(true);
                else if (dy > 35 && sheetExpandedRef.current) setExpanded(false);
                setDragOffset(0);
                dragDelta.current = 0;
              }}
            >
              {sheetExpanded
                ? detailCards(selectedItems)
                : selectedItems.length === 0
                  ? detailCards([])
                  : detailCards([selectedItems[0]])}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
