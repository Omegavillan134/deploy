import { redirect } from "next/navigation";
import CalendarEventForm from "@/components/dashboard/CalendarEventForm";
import CalendarBoard, { type CalItem } from "@/components/dashboard/CalendarBoard";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { schoolDateKey } from "@/lib/calendar-date";




import { schoolTimeMinutes } from "@/lib/calendar-order";

function dateKey(d: Date) {
  return schoolDateKey(d);
}

function norm(s: string) {
  return s
    .toLowerCase()
    .replace(/^due:\s*/i, "")
    .replace(/^assignment:\s*/i, "")
    .replace(/\s+/g, " ")
    .trim();
}

export default async function CalendarPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  

  const classFilter =
    user.role === "TEACHER"
      ? { class: { teacherId: user.id } }
      : user.role === "ADMIN"
        ? {}
        : { class: { enrollments: { some: { userId: user.id } } } };

  const meetingFilter =
    user.role === "TEACHER"
      ? { class: { teacherId: user.id } }
      : user.role === "ADMIN"
        ? {}
        : { class: { enrollments: { some: { userId: user.id } } } };

  const loadFilterClasses = async () =>
    user.role === "ADMIN"
      ? await db.class.findMany({ select: { id: true, name: true }, orderBy: { name: "asc" } })
      : user.role === "TEACHER"
        ? await db.class.findMany({
            where: { teacherId: user.id },
            select: { id: true, name: true },
            orderBy: { name: "asc" },
          })
        : (
            await db.enrollment.findMany({
              where: { userId: user.id },
              include: { class: { select: { id: true, name: true } } },
            })
          ).map((e) => e.class);

   
  const eventWhere =
    user.role === "ADMIN"
      ? {}
      : {
          OR: [
            classFilter,
            { kind: "SCHOOL_EVENT" as const },
          ],
        };

  const [assignments, events, holidays, meetings, filterClasses] = await Promise.all([
    db.assignment.findMany({
      where: { dueAt: { not: null }, ...classFilter },
      include: { class: true },
    }),
    db.calendarEvent.findMany({
      where: eventWhere,
      include: { class: true },
    }),
    db.holiday.findMany(),
    db.classMeeting.findMany({
      where: meetingFilter,
      include: { class: true },
    }),
    loadFilterClasses(),
  ]);

   
  const assignmentKeys = new Set(
    assignments.map((a) => `${dateKey(a.dueAt!)}::${norm(a.title)}`)
  );

  const items: CalItem[] = [];
  const seen = new Set<string>();

  const push = (it: CalItem) => {
    const k = `${it.dateKey}::${it.kind}::${norm(it.title)}`;
    if (seen.has(k)) return;
     
    if (it.kind !== "ASSIGNMENT" && it.kind !== "HOLIDAY" && it.kind !== "CLASS_SESSION" &&
        assignmentKeys.has(`${it.dateKey}::${norm(it.title)}`)) return;
    seen.add(k);
    items.push(it);
  };

  for (const a of assignments) {
    const dt = a.dueAt!;
    push({
      id: `asg-${a.id}`,
      dateKey: dateKey(dt),
      timeLabel: dt.toLocaleTimeString("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }),
      startMinutes: schoolTimeMinutes(dt),
      kind: "ASSIGNMENT",
      label: a.title,
      title: a.title,
      detail: `${a.class.name} · ${a.points} pts`,
      color: "#546E7A",
      href: `/dashboard/classes/${a.classId}/assignments/${a.id}`,
      classId: a.classId,
      className: a.class.name,
    });
  }

  for (const ev of events) {
    const dt = new Date(ev.startsAt);
     
    if (ev.kind === "HOMEWORK" && assignmentKeys.has(`${dateKey(dt)}::${norm(ev.title)}`)) continue;
    if (/^due:\s*/i.test(ev.title)) continue;

     
     
    const kindMap: Record<string, CalItem["kind"]> = {
      HOMEWORK: "ASSIGNMENT",
      EXAM: "EXAM",
      ACTIVITY: "ACTIVITY",
      PRESENTATION: "PRESENTATION",
      CLASS: "CLASS_SESSION",
      SCHOOL_EVENT: "SCHOOL_EVENT",
    };
    const displayKind = kindMap[ev.kind] ?? "ACTIVITY";

    push({
      id: `ev-${ev.id}`,
      dateKey: dateKey(dt),
      timeLabel: dt.toLocaleTimeString("en-PH", { timeZone: "Asia/Manila", hour: "numeric", minute: "2-digit" }),
      startMinutes: schoolTimeMinutes(dt),
      kind: displayKind,
      label: ev.title,
      title: ev.title,
      detail: [ev.class?.name, ev.description].filter(Boolean).join(" · ") || undefined,
      color: ev.color ?? "#2e7d32",
      href: ev.classId ? `/dashboard/classes/${ev.classId}` : undefined,
      classId: ev.classId ?? undefined,
      className: ev.class?.name,
    });
  }

  for (const h of holidays) {
    if (h.recurring) continue;
    const d = new Date(h.date);
    push({
      id: `hol-${h.id}`,
      dateKey: dateKey(d),
      kind: "HOLIDAY",
      allDay: true,
      label: h.name,
      title: h.name,
      detail: "Holiday / suspension",
      color: "#8E24AA",
    });
  }

  const recurringHolidays = holidays
    .filter((h) => h.recurring)
    .map((h) => {
      const d = new Date(h.date);
      return { id: h.id, name: h.name, month: d.getUTCMonth() + 1, day: d.getUTCDate() };
    });

  const meetingSummaries = meetings.map((m) => ({
    id: m.id,
    classId: m.classId,
    className: m.class.name,
    dayOfWeek: m.dayOfWeek,
    startTime: m.startTime,
    endTime: m.endTime,
    recurring: m.recurring,
    startsOn: m.startsOn ? m.startsOn.toISOString().slice(0, 10) : null,
    endsOn: m.endsOn ? m.endsOn.toISOString().slice(0, 10) : null,
  }));

  const now = new Date();

  return (
    <div className="dash-page dash-screen">
      <div className="flex flex-wrap items-end justify-between gap-3 shrink-0">
        <div>
          <h1 className="dash-title">Calendar</h1>
        </div>
        {user.role !== "STUDENT" && (user.role === "ADMIN" || filterClasses.length > 0) && (
          <CalendarEventForm classes={filterClasses} isAdmin={user.role === "ADMIN"}  />
        )}
      </div>
      <div className="flex-1 min-h-0 flex flex-col w-full">
        <CalendarBoard items={items} initialTodayKey={schoolDateKey(now)} classes={filterClasses} recurringHolidays={recurringHolidays} meetings={meetingSummaries} />
      </div>
    </div>
  );
}
