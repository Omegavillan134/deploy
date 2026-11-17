"use client";

import { Suspense, createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useSearchParams } from "next/navigation";
import { Skeleton } from "@/components/ui/Skeleton";
import { DashboardRole } from "./DashboardRole";
import styles from "./DashboardLoading.module.css";
import { useLoadingCounts } from "./LoadingLayoutMemory";
import { placeholderCount, type LoadingCounts } from "@/lib/loading-layout";

type Section =
  | "overview"
  | "classes"
  | "class"
  | "assignment"
  | "assignments"
  | "calendar"
  | "notifications"
  | "settings"
  | "users"
  | "security"
  | "holidays"
  | "search"
  | "grades";
const repeat = (count: number) => Array.from({ length: count }, (_, index) => index);
const Counts = createContext<LoadingCounts>({});
const Space = createContext({ width: 800, height: 520 });
function useVisibleItems(enabled = true, grid = false) {
  const container = useRef<HTMLDivElement>(null);
  const firstItem = useRef<HTMLDivElement>(null);
  const [count, setCount] = useState(3);
  useEffect(() => {
    const area = container.current;
    const item = firstItem.current;
    if (!enabled || !area || !item) return;
    const measure = () => {
      const bounds = item.getBoundingClientRect();
      if (bounds.height <= 0) return;
      const style = getComputedStyle(area);
      const gap = grid ? parseFloat(style.rowGap) || 0 : 0;
      const columns = grid ? Math.max(1, style.gridTemplateColumns.split(" ").length) : 1;
      const available = area.clientHeight - (bounds.top - area.getBoundingClientRect().top);
      setCount(Math.max(1, Math.ceil((available + gap) / (bounds.height + gap))) * columns);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(area);
    observer.observe(item);
    return () => observer.disconnect();
  }, [enabled, grid]);
  return { container, firstItem, count };
}
function useRows(key: string, rowHeight = 80, reserve = 110, fallback = 3, columns = 1) {
  const counts = useContext(Counts);
  const { height } = useContext(Space);
  return placeholderCount(
    counts[key],
    Math.ceil(Math.max(1, height - reserve) / rowHeight) * columns,
    fallback,
  );
}
function Empty() {
  return (
    <div className={styles.empty}>
      <Skeleton className="h-10 w-10" />
      <Skeleton className="h-3 w-32" />
    </div>
  );
}
const Line = ({ short = false }: { short?: boolean }) => (
  <Skeleton className={short ? "h-3 w-28" : "h-4 w-3/4"} />
);
const Button = () => <Skeleton className="h-10 w-32 shrink-0" />;

function Header({ action = false, date = false }: { action?: boolean; date?: boolean }) {
  return (
    <div className={styles.header}>
      <Skeleton className="h-9 w-64" />
      {(action || date) && (
        <div className={styles.actions}>
          {date && <Skeleton className="h-14 w-48" />}
          {action && <Button />}
        </div>
      )}
    </div>
  );
}
function Tabs({ count = 3 }: { count?: number }) {
  return (
    <div className={styles.tabs}>
      {repeat(count).map((index) => (
        <Skeleton key={index} className="h-10 w-28" />
      ))}
    </div>
  );
}
function Row({ avatar = true }: { avatar?: boolean }) {
  return (
    <div className={styles.row}>
      {avatar && <Skeleton className="h-10 w-10 shrink-0" />}
      <div className={styles.lines}>
        <Line />
        <Line short />
      </div>
      <Skeleton className="h-5 w-16 shrink-0" />
    </div>
  );
}
function ListCard({ count = 3 }: { count?: number }) {
  return (
    <div className={`card ${styles.listCard}`}>
      <div className={styles.cardHeading}>
        <Line />
        <Skeleton className="h-5 w-16" />
      </div>
      {count ? repeat(count).map((index) => <Row key={index} />) : <Empty />}
    </div>
  );
}
function Stats({ count = 3 }: { count?: number }) {
  return (
    <div className={`${styles.stats} ${count === 4 ? styles.adminStats : ""}`}>
      {repeat(count).map((index) => (
        <div key={index} className={`card ${styles.stat}`}>
          <Skeleton className="h-7 w-10" />
          <Skeleton className="h-3 w-20" />
        </div>
      ))}
    </div>
  );
}
function Table({ columns = 5, fillVisible = false }: { columns?: number; fillVisible?: boolean }) {
  const { width } = useContext(Space);
  const knownRows = useRows("rows", width < 768 ? 125 : 52);
  const { container, firstItem, count } = useVisibleItems(fillVisible);
  const rows = fillVisible ? count : knownRows;
  const grid = { gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` };
  return (
    <div className={`card ${styles.table}`}>
      <div className={styles.tableHeading} style={grid}>
        {repeat(columns).map((index) => (
          <Line key={index} short />
        ))}
      </div>
      <div ref={container} className={styles.clipped}>
        {rows ? (
          repeat(rows).map((index) => (
            <div
              ref={index === 0 ? firstItem : undefined}
              key={index}
              className={styles.tableRow}
              style={grid}
            >
              {repeat(columns).map((column) => (
                <Line key={column} short={column > 1} />
              ))}
            </div>
          ))
        ) : (
          <Empty />
        )}
      </div>
    </div>
  );
}
function Filters() {
  return (
    <div className={styles.filters}>
      {repeat(3).map((index) => (
        <Skeleton key={index} className="h-11 w-full" />
      ))}
    </div>
  );
}
function Overview() {
  const role = useContext(DashboardRole);
  const classes = useRows("classes", 70, 160);
  const primary = useRows("primary", 80, 360, 2);
  const secondary = useRows("secondary", 80, 360, 2);
  const announcements = useRows("announcements", 80, 450, 0);
  return (
    <>
      <Header date />
      {role === "ADMIN" ? (
        <>
          <Stats count={4} />
          <AccountCards heading />
        </>
      ) : (
        <div className={styles.clipped}>
          <ListCard count={Math.min(classes, 3)} />
          <div className={styles.twoColumns}>
            <ListCard count={primary} />
            <ListCard count={secondary} />
          </div>
          {role === "STUDENT" && announcements > 0 && <ListCard count={announcements} />}
        </div>
      )}
    </>
  );
}
function Classes() {
  const { container, firstItem, count } = useVisibleItems(true, true);
  return (
    <>
      <Header action />
      {count ? (
        <div ref={container} className={styles.classGrid}>
          {repeat(count).map((index) => (
            <div ref={index === 0 ? firstItem : undefined} key={index} className={`card ${styles.classCard}`}>
              <Line short />
              <Skeleton className="h-6 w-5/6" />
              <Line />
              <div className={styles.actions}>
                <Skeleton className="h-7 w-24" />
                <Skeleton className="h-7 w-28" />
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className={`card ${styles.clipped}`}>
          <Empty />
        </div>
      )}
    </>
  );
}
function AccountCards({ heading = false }: { heading?: boolean }) {
  const { container, firstItem, count } = useVisibleItems(true, true);
  const cards = <div ref={container} className={styles.accountGrid}>
    {repeat(count).map(index => <div ref={index === 0 ? firstItem : undefined} key={index} className={`card ${styles.accountCard}`}>
      {repeat(3).map(field => <div key={field} className="space-y-2"><Skeleton className="h-3 w-16" /><Skeleton className={`h-4 ${field === 1 ? "w-full" : "w-3/4"}`} /></div>)}
      <div className="grid grid-cols-2 gap-4">{repeat(2).map(field => <div key={field} className="space-y-2"><Skeleton className="h-3 w-12" /><Skeleton className="h-4 w-20" /></div>)}</div>
    </div>)}
  </div>;
  return heading ? <div className={`card ${styles.accountsPanel}`}><Skeleton className="h-5 w-36" />{cards}</div> : cards;
}
function ClassContent() {
  const query = useSearchParams();
  const tab = query.get("tab") ?? "stream";
  const teacher = useContext(DashboardRole) !== "STUDENT";
  const work = useRows("assignments", teacher ? 150 : 90, 220);
  const students = useRows("students", 75, 280);
  const announcements = useRows("announcements", 185, 210, 2);
  return (
    <>
      <Button />
      <div className={styles.classBanner}>
        <Skeleton className="h-8 w-80" />
        <Line short />
      </div>
      <Tabs />
      {tab === "classwork" ? (
        <>
          <div className={styles.header}>
            <div className={styles.actions}>
              <Button />
              <Button />
            </div>
            {teacher && <Button />}
          </div>
          <div className={styles.clipped}>
            {work ? (
              repeat(work).map((index) => (
                <div key={index} className={`card ${styles.workCard}`}>
                  <Row />
                  {teacher && (
                    <div className={styles.end}>
                      <Button />
                      <Button />
                    </div>
                  )}
                </div>
              ))
            ) : (
              <Empty />
            )}
          </div>
        </>
      ) : tab === "people" ? (
        <div className={styles.clipped}>
          <ListCard count={1} />
          <Skeleton className="mb-3 h-11 w-80" />
          <ListCard count={students} />
        </div>
      ) : (
        <div className={styles.clipped}>
          {teacher && <Button />}
          {announcements ? (
            repeat(announcements).map((index) => (
              <div key={index} className={`card ${styles.announcement}`}>
                <Row />
                <Line />
                <Line />
                <Skeleton className="h-4 w-1/2" />
              </div>
            ))
          ) : (
            <Empty />
          )}
        </div>
      )}
    </>
  );
}
function Assignment() {
  const role = useContext(DashboardRole);
  const teacher = role === "TEACHER" || role === "ADMIN";
  const submissions = useRows("submissions", 260, 260, 1);
  const students = useRows("students", 75, 360, 2);
  return (
    <>
      <Button />
      <div className={`${styles.assignment} ${teacher ? styles.teacherAssignment : ""}`}>
        <div className={styles.clipped}>
          <div className={`card ${styles.assignmentCard}`}>
            <Row />
            <Skeleton className="h-24 w-full" />
          </div>
          {teacher && submissions === 0 ? (
            <div className={`card ${styles.assignmentCard}`}>
              <Line />
              <Empty />
            </div>
          ) : (
            repeat(teacher ? submissions : 1).map((index) => (
              <div key={index} className={`card ${styles.assignmentCard}`}>
                <Line />
                <Tabs count={teacher ? 2 : 1} />
                <Skeleton className="h-28 w-full" />
                <div className={styles.twoColumns}>
                  <Skeleton className="h-20 w-full" />
                  <Skeleton className="h-20 w-full" />
                </div>
                <div className={styles.actions}>
                  <Button />
                  <Button />
                </div>
              </div>
            ))
          )}
        </div>
        {teacher && (
          <div className={`card ${styles.progress}`}>
            <Line />
            {repeat(3).map((index) => (
              <div key={index} className={styles.progressStat}>
                <Skeleton className="h-8 w-20" />
                <Line short />
              </div>
            ))}
            <Skeleton className="h-10 w-full" />
            {repeat(students).map((index) => (
              <Row key={index} />
            ))}
          </div>
        )}
      </div>
    </>
  );
}
function Calendar() {
  const role = useContext(DashboardRole);
  const counts = useContext(Counts);
  const days = useRows("days", 112, 230, 3);
  const selected = useRows("selected", 120, 170, 2);
  return (
    <>
      <Header action={role === "ADMIN" || role === "TEACHER"} />
      <div className={styles.calendar}>
        <div className={`card ${styles.calendarMain}`}>
          <div className={styles.calendarToolbar}>
            <div className={styles.twoColumns}>
              <Skeleton className="h-10 w-full" />
              <Skeleton className="h-10 w-full" />
            </div>
            <div className={styles.header}>
              <Skeleton className="h-6 w-48" />
              <div className={styles.actions}>
                <Button />
                <Button />
              </div>
            </div>
          </div>
          <div className={styles.weekHeading}>
            {repeat(7).map((index) => (
              <div key={index}>
                <Skeleton className="mx-auto h-3 w-8" />
                <Skeleton className="mx-auto mt-3 h-10 w-10" />
              </div>
            ))}
          </div>
          <div className={styles.weekGrid}>
            {repeat(7).map((index) => (
              <div key={index}>
                {repeat(placeholderCount(counts[`day${index}`], 3, 1)).map((item) => (
                  <Skeleton key={item} className="mb-2 h-16 w-full" />
                ))}
              </div>
            ))}
          </div>
          <div className={styles.agenda}>
            {repeat(days).map((index) => (
              <div key={index} className={styles.agendaRow}>
                <div className={styles.lines}>
                  <Skeleton className="h-3 w-9" />
                  <Skeleton className="h-8 w-9" />
                </div>
                <Skeleton className="h-14 w-full" />
              </div>
            ))}
          </div>
        </div>
        <div className={`card ${styles.calendarAside}`}>
          <div className={styles.cardHeading}>
            <Line />
          </div>
          {repeat(selected).map((index) => (
            <div key={index} className={styles.announcement}>
              <Line short />
              <Line />
              <Line short />
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
function Notifications() {
  const { container, firstItem, count: rows } = useVisibleItems();
  return (
    <>
      <Header action />
      <div className={`card ${styles.inbox}`}>
        <div className={styles.inboxToolbar}>
          <Tabs count={2} />
          <div className={styles.twoColumns}>
            <Skeleton className="h-10 w-full" />
            <Skeleton className="h-10 w-full" />
          </div>
        </div>
        <div ref={container} className={styles.clipped}>
          {rows === 0 ? (
            <Empty />
          ) : (
            <div className={styles.cardHeading}>
              <Line short />
            </div>
          )}
          {repeat(rows).map((index) => (
            <div ref={index === 0 ? firstItem : undefined} key={index} className={styles.notification}>
              <Skeleton className="h-10 w-10 shrink-0" />
              <div className={styles.lines}>
                <Line />
                <Line />
                <Line short />
              </div>
              <div className={styles.timestamp}>
                <Skeleton className="h-3 w-20" />
                <Skeleton className="h-7 w-7" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </>
  );
}
function Settings() {
  const counts = useContext(Counts);
  const role = useContext(DashboardRole);
  const fields = counts.profileFields ?? (role === "STUDENT" ? 6 : 5);
  return (
    <>
      <Header />
      <div className={`card ${styles.settings}`}>
        <div className={styles.settingsTabs}>
          {repeat(4).map((index) => (
            <Skeleton key={index} className="h-10 w-full" />
          ))}
        </div>
        <div className={styles.settingsBody}>
          <Line />
          <div className={styles.profile}>
            <Skeleton className="h-12 w-12 !rounded-full" />
            <div className={styles.lines}>
              <Line />
              <Line short />
            </div>
          </div>
          <div className={styles.profileFields}>
            {repeat(fields).map((index) => (
              <div key={index} className={styles.lines}>
                <Line short />
                <Skeleton className="h-5 w-4/5" />
              </div>
            ))}
          </div>
        </div>
      </div>
    </>
  );
}
function Tasks() {
  const counts = useContext(Counts);
  const { height } = useContext(Space);
  let remaining = Math.max(1, Math.ceil((height - 160) / 75));
  const buckets = ["earlier", "no-date", "this-week", "next-week", "later"].filter(
    (key) => key !== "earlier" || (counts[key] ?? 0) > 0,
  );
  return (
    <>
      <Header />
      <Button />
      <div className={`card ${styles.inbox}`}>
        <Tabs />
        <div className={styles.cardHeading}>
          <Skeleton className="h-11 w-64" />
        </div>
        <div className={styles.clipped}>
          {buckets.map((key) => {
            const count = Math.min(remaining, counts[key] ?? (key === "this-week" ? 2 : 0));
            remaining = Math.max(0, remaining - count);
            return (
              <div key={key}>
                <div className={styles.cardHeading}>
                  <Line />
                  <Skeleton className="h-4 w-8" />
                </div>
                {repeat(count).map((index) => (
                  <Row key={index} />
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
function Search() {
  const classes = useRows("classes", 75, 160, 2);
  const assignments = useRows("assignments", 75, 350, 1);
  const people = useRows("people", 75, 450, 0);
  return (
    <>
      <Header />
      <div className={styles.actions}>
        <Skeleton className="h-12 flex-1" />
        <Button />
      </div>
      <div className={styles.clipped}>
        {classes > 0 && <ListCard count={classes} />}
        {assignments > 0 && <ListCard count={assignments} />}
        {people > 0 && <ListCard count={people} />}
        {!classes && !assignments && !people && <Empty />}
      </div>
    </>
  );
}
function Grades() {
  const { container, firstItem, count } = useVisibleItems();
  return <><Header /><Button /><div className={`card ${styles.inbox}`}><div className={styles.cardHeading}><Skeleton className="h-11 w-64" /></div><div ref={container} className={styles.clipped}>{repeat(count).map(index => <div ref={index === 0 ? firstItem : undefined} key={index}><Row avatar={false} /></div>)}</div></div></>;
}
function SectionContent({ section }: { section: Section }) {
  switch (section) {
    case "overview":
      return <Overview />;
    case "classes":
      return <Classes />;
    case "class":
      return (
        <Suspense
          fallback={
            <>
              <Header />
              <Tabs />
              <ListCard />
            </>
          }
        >
          <ClassContent />
        </Suspense>
      );
    case "assignment":
      return <Assignment />;
    case "calendar":
      return <Calendar />;
    case "notifications":
      return <Notifications />;
    case "settings":
      return <Settings />;
    case "assignments":
      return <Tasks />;
    case "security":
      return (
        <>
          <Header />
          <Stats />
          <div className={`card ${styles.inbox}`}>
            <Tabs count={2} />
            <Filters />
            <Table columns={4} />
          </div>
        </>
      );
    case "users":
      return (
        <>
          <Header />
          <div className={styles.accountFilters}><Skeleton className="h-11 w-full sm:max-w-md" /><div className="flex gap-2"><Skeleton className="h-10 w-14" /><Skeleton className="h-10 w-24" /><Skeleton className="h-10 w-24" /></div></div>
          <AccountCards />
        </>
      );
    case "holidays":
      return (
        <>
          <Header action />
          <Table columns={4} fillVisible />
        </>
      );
    case "search":
      return <Search />;
    case "grades":
      return <Grades />;
  }
}
function dashboardSection(path: string): Section {
  if (/\/assignments\/[^/]+$/.test(path)) return "assignment";
  if (/\/classes\/[^/]+$/.test(path)) return "class";
  const last = path.split("/").filter(Boolean).pop();
  const sections: Section[] = [
    "classes",
    "assignments",
    "calendar",
    "notifications",
    "settings",
    "users",
    "security",
    "holidays",
    "search",
    "grades",
  ];
  return sections.find((section) => section === last) ?? "overview";
}
export default function DashboardLoading({ section }: { section?: Section }) {
  const pathname = usePathname();
  const current = section ?? dashboardSection(pathname);
  const counts = useLoadingCounts();
  const content = useRef<HTMLDivElement>(null);
  const [space, setSpace] = useState({ width: 800, height: 520 });
  useEffect(() => {
    const element = content.current;
    if (!element) return;
    const measure = () =>
      setSpace((previous) => {
        const next = { width: window.innerWidth, height: element.clientHeight };
        return previous.width === next.width && previous.height === next.height ? previous : next;
      });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return (
    <Counts.Provider value={counts}>
      <Space.Provider value={space}>
        <div
          className={`dash-page dash-screen ${styles.screen} ${current === "settings" ? styles.settingsScreen : ""} ${current === "security" ? styles.securityScreen : ""}`}
          role="status"
          aria-label={`Loading ${current === "class" ? "class details" : current}`}
          aria-busy="true"
        >
          <span className="sr-only">Loading…</span>
          <div ref={content} aria-hidden="true" className={styles.content}>
            <SectionContent section={current} />
          </div>
        </div>
      </Space.Provider>
    </Counts.Provider>
  );
}



