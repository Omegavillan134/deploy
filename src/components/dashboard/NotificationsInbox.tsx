"use client";

import { Fragment, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { schoolDateKey } from "@/lib/calendar-date";
import styles from "./NotificationsInbox.module.css";
import Icon from "@/components/ui/Icon";
import SelectField from "@/components/ui/SelectField";
import { groupNotifications, type InboxNotification, type NotificationGroup } from "@/lib/notification-groups";
import { useNotificationState } from "./NotificationState";
import { useRememberLoadingLayout } from "./LoadingLayoutMemory";

type Notification = InboxNotification;
type ImageName = "bell" | "file" | "message" | "book" | "award" | "calendar" | "check" | "checks" | "inbox" | "security" | "person";
const images: Record<ImageName, string> = {
  bell: "notifications", file: "assignment", message: "campaign", book: "description",
  award: "check_circle", calendar: "calendar_month", check: "check", checks: "check_circle",
  inbox: "notifications_off",
  security: "admin_panel_settings", person: "person",
};
function InboxIcon({ name }: { name: ImageName }) { return <Icon name={images[name]} />; }
function category(title: string): { icon: ImageName; label: string } {
  if (/^Security alert:/i.test(title)) return { icon: "security", label: "Security" };
  if (/^Teacher approval required$/i.test(title)) return { icon: "person", label: "Account approval" };
  if (/grad|feedback/i.test(title)) return { icon: "award", label: "Grade" };
  if (/assign|submission/i.test(title)) return { icon: "file", label: "Coursework" };
  if (/announce/i.test(title)) return { icon: "message", label: "Announcement" };
  if (/material/i.test(title)) return { icon: "book", label: "Material" };
  if (/schedule|event|calendar/i.test(title)) return { icon: "calendar", label: "Schedule" };
  return { icon: "bell", label: "Notification" };
}

export default function NotificationsInbox({ items, classes, teacher, admin = false }: {
  items: Notification[]; classes: { id: string; label: string }[]; teacher: boolean; admin?: boolean;
}) {
  const router = useRouter();
  const { setUnreadCount } = useNotificationState();
  const [rows, setRows] = useState(items);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const [period, setPeriod] = useState("all");
  const [selectedClass, setSelectedClass] = useState("all");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [today, setToday] = useState(() => schoolDateKey());
  useEffect(() => {
    setRows(items);
  }, [items]);
  useEffect(() => {
    const timer = window.setInterval(() => setToday(schoolDateKey()), 60_000);
    return () => window.clearInterval(timer);
  }, []);
  const unread = rows.filter(n => !n.readAt).length;
  const yesterday = schoolDateKey(new Date(new Date(today + "T12:00:00+08:00").getTime() - 86_400_000));
  const visible = useMemo(() => {
    const days = period === "7" ? 6 : 29;
    const start = schoolDateKey(new Date(new Date(today + "T12:00:00+08:00").getTime() - days * 86_400_000));
    const matching = rows.filter(n => {
      if (filter === "unread" && n.readAt) return false;
      if (admin) {
        const kind = category(n.title).label;
        if (selectedClass === "approvals" && kind !== "Account approval") return false;
        if (selectedClass === "security" && kind !== "Security") return false;
        if (selectedClass === "other" && ["Account approval", "Security"].includes(kind)) return false;
      } else if (selectedClass === "general" ? n.classId !== null : selectedClass !== "all" && n.classId !== selectedClass) return false;
      const date = schoolDateKey(new Date(n.createdAt));
      if (period === "all") return true;
      if (period === "today") return date === today;
      if (period === "yesterday") return date === yesterday;
      return date >= start && date <= today;
    });
    return groupNotifications(matching, teacher);
  }, [rows, filter, period, selectedClass, today, yesterday, teacher, admin]);
  useRememberLoadingLayout("/dashboard/notifications", { rows: visible.length });
  const group = (n: Notification) => {
    const key = schoolDateKey(new Date(n.createdAt));
    return key === today ? "Today" : key === yesterday ? "Yesterday" : "Earlier";
  };
  const updateRead = async (notification?: NotificationGroup) => {
    if (busy) return;
    
    setBusy(true); setError("");
    try {
      const response = await fetch(notification ? `/api/notifications/${encodeURIComponent(notification.id)}` : "/api/notifications/read-all", {
        method: notification ? "PATCH" : "POST",
        ...(notification ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify({ read: !notification.readAt, ids: notification.ids }) } : {}),
      });
      if (!response.ok) {
        if (response.status >= 500) throw new Error("The service is temporarily unavailable. Please try again in a moment.");
        const result = await response.json().catch(() => ({}));
        throw new Error(result.error ?? "Could not update notifications. Please try again.");
      }
      const now = new Date().toISOString();
      const nextRows = rows.map(n => notification
        ? notification.ids.includes(n.id) ? { ...n, readAt: notification.readAt ? null : now } : n
        : { ...n, readAt: n.readAt ?? now });
      setRows(nextRows);
      setUnreadCount(groupNotifications(nextRows.filter(n => !n.readAt), teacher).length);
      router.refresh();
    } catch (err) { setError(err instanceof Error ? err.message : "Could not update notifications."); }
    finally { setBusy(false); }
  };
  return <div className={styles.page}>
    <header className={styles.heading}>
      <h1 className="dash-title">Notifications</h1>
      <button type="button" className={`${styles.markAll} btn-outline btn-sm`} onClick={() => updateRead()} disabled={busy || !unread}
        title={undefined}>
        <InboxIcon name="checks" />Mark all read
      </button>
    </header>
    {error && <p className={styles.error} role="alert">{error}</p>}
    <section className={`${styles.inbox} card`} aria-label="Notification inbox">
      <div className={styles.toolbar}>
        <div className={styles.tabs} role="tablist" aria-label="Notification filter">
          {(["all", "unread"] as const).map(value => <button key={value} id={`notifications-tab-${value}`} type="button" role="tab"
            aria-selected={filter === value} aria-controls="notifications-list" tabIndex={filter === value ? 0 : -1}
            className={`${styles.tab} ${filter === value ? styles.selected : ""}`} onClick={() => setFilter(value)}
            onKeyDown={event => {
              if (["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) {
                event.preventDefault();
                const next = event.key === "Home" ? "all" : event.key === "End" ? "unread" : filter === "all" ? "unread" : "all";
                setFilter(next); document.getElementById(`notifications-tab-${next}`)?.focus();
              }
            }}>
            {value === "all" ? "All" : "Unread"}
          </button>)}
        </div>
        <div className={styles.filters}>
        <SelectField className={styles.classFilter} label={admin ? "Filter notifications by type" : "Filter notifications by class"} value={selectedClass} onChange={setSelectedClass} compact
          options={admin ? [{ value: "all", label: "All types" }, { value: "approvals", label: "Teacher approvals" }, { value: "security", label: "Security alerts" }, { value: "other", label: "Other updates" }] : [{ value: "all", label: "All classes" }, ...classes.map(c => ({ value: c.id, label: c.label })),
            ...(rows.some(n => !n.classId) ? [{ value: "general", label: "General updates" }] : [])]} />
        <SelectField className={styles.dateFilter} label="Filter notifications by date" value={period} onChange={setPeriod} compact
          options={[
            { value: "all", label: "All dates" }, { value: "today", label: "Today" },
            { value: "yesterday", label: "Yesterday" }, { value: "7", label: "Last 7 days" },
            { value: "30", label: "Last 30 days" },
          ]} />
        </div>
      </div>
      <div className={styles.list} id="notifications-list" role="tabpanel" aria-labelledby={`notifications-tab-${filter}`} tabIndex={0}>
        {visible.length === 0 ? <div className={styles.empty}>
          <InboxIcon name="inbox" /><h2>{selectedClass !== "all" ? "No matching notifications" : period !== "all" ? "No notifications for this period" : "You’re all caught up"}</h2>
          {(period !== "all" || selectedClass !== "all") && <button type="button" className="btn-outline btn-sm" onClick={() => { setPeriod("all"); setSelectedClass("all"); }}>Clear filters</button>}
        </div> : visible.map((n, index) => {
          const kind = category(n.title);
          const date = new Date(n.createdAt);
          const time = date.toLocaleTimeString("en-PH", { hour: "numeric", minute: "2-digit", timeZone: "Asia/Manila" });
          return <Fragment key={n.id}>
            {(index === 0 || group(visible[index - 1]) !== group(n)) && <h2 className={styles.group}>{group(n)}</h2>}
            <article className={`${styles.row} ${!n.readAt ? styles.unread : ""}`}>
              <span className={styles.icon}><InboxIcon name={kind.icon} /></span>
              <div className={styles.content}>
                <div className={styles.title}>
                  {n.link ? <Link href={n.link}>{n.title}</Link> : <span>{n.title}</span>}
                  {!n.readAt && <span className="sr-only">Unread</span>}
                </div>
                <p className={styles.body}>{n.body}</p>
                <span className={styles.category}>{kind.label}</span>
              </div>
              <div className={styles.actions}>
                <time dateTime={n.createdAt} title={date.toLocaleString("en-PH", { dateStyle: "full", timeStyle: "short", timeZone: "Asia/Manila" })} suppressHydrationWarning>
                  {group(n) === "Earlier" && <span>{date.toLocaleDateString("en-PH", { month: "short", day: "numeric", year: "numeric", timeZone: "Asia/Manila" })}</span>}
                  {time}
                </time>
                <button type="button" className={styles.readButton} disabled={busy} onClick={() => updateRead(n)}
                  aria-label={`${n.readAt ? "Mark unread" : "Mark read"}: ${n.title}`}
                  title={n.readAt ? "Mark unread" : "Mark read"}>
                  <InboxIcon name={n.readAt ? "bell" : "check"} />
                </button>
              </div>
            </article>
          </Fragment>;
        })}
      </div>
    </section>
  </div>;
}
