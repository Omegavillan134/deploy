import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getClassAccess } from "@/lib/class-access";
import PostAnnouncement from "@/components/dashboard/class/PostAnnouncement";
import CreateAssignment from "@/components/dashboard/class/CreateAssignment";
import AddMaterial from "@/components/dashboard/class/AddMaterial";
import LocalDateTime from "@/components/ui/LocalDateTime";
import Icon from "@/components/ui/Icon";

import ClassworkPanel from "@/components/dashboard/class/ClassworkPanel";
import PeopleList from "@/components/dashboard/class/PeopleList";
import ClassSchedule from "@/components/dashboard/class/ClassSchedule";
import ContentActions from "@/components/dashboard/class/ContentActions";
import ClassLiveUpdates from "@/components/dashboard/class/ClassLiveUpdates";
import { classContentVersion } from "@/lib/class-content-version";
import { RememberLoadingLayout } from "@/components/dashboard/LoadingLayoutMemory";



export default async function ClassPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ tab?: string }>;
}) {
  const { user, cls, isTeacher, isMember } = await getClassAccess((await params).id);
  if (!user) redirect("/login");
  if (!cls) notFound();
  if (!isMember) {
    return (
      <div className="card p-10 text-center">
        <Icon name="lock" className=" text-4xl text-amber-600" />
        <p className="mt-3 font-semibold text-ink">You are not enrolled in this class.</p>
        <Link href="/dashboard/classes" className="btn-outline btn-sm mt-5 inline-flex">Back to classes</Link>
      </div>
    );
  }

  const tab = (await searchParams).tab ?? "stream";

  const [announcements, assignments, materials, enrollments, meetings] = await Promise.all([
    db.announcement.findMany({ where: { classId: cls.id }, include: { attachments: true }, orderBy: { createdAt: "desc" } }),
    db.assignment.findMany({ where: { classId: cls.id }, include: { attachments: { select: { id: true, fileName: true } } }, orderBy: { createdAt: "desc" } }),
    db.material.findMany({ where: { classId: cls.id }, orderBy: { createdAt: "desc" } }),
    db.enrollment.findMany({ where: { classId: cls.id, user: { role: "STUDENT" } }, include: { user: true } }),
    db.classMeeting.findMany({ where: { classId: cls.id }, orderBy: [{ dayOfWeek: "asc" }, { startTime: "asc" }] }),
  ]);

  const meetingSummaries = meetings.map((m) => ({
    id: m.id,
    dayOfWeek: m.dayOfWeek,
    startTime: m.startTime,
    endTime: m.endTime,
    recurring: m.recurring,
    startsOn: m.startsOn ? m.startsOn.toISOString().slice(0, 10) : null,
    endsOn: m.endsOn ? m.endsOn.toISOString().slice(0, 10) : null,
  }));

  const tabs = [
    { id: "stream", label: "Stream" },
    { id: "classwork", label: "Classwork" },
    { id: "schedule", label: "Schedule" },
    { id: "people", label: "People" },
  ];

  return (
    <div className="dash-page dash-screen">
      <RememberLoadingLayout path={`/dashboard/classes/${cls.id}`} counts={{ announcements: announcements.length, assignments: assignments.length, materials: materials.length, students: enrollments.length }} />
      <ClassLiveUpdates classId={cls.id} initialVersion={classContentVersion({ announcements, assignments, materials, enrollments })} />
      <Link href="/dashboard/classes" className="btn-outline btn-sm self-start shrink-0 !border-forest-700/50 !bg-mint-100 !px-4 !py-2 !font-bold hover:!bg-mint-200">
        <Icon name="arrow_back" className="text-lg" />{user.role === "ADMIN" ? "Back to all classes" : "Back to my classes"}
      </Link>

      <div className="class-banner card shrink-0 p-4 sm:p-6 bg-gradient-to-br from-white to-mint-50/60">
        <p className="hidden sm:block text-xs font-bold text-forest-700">{cls.section} {isTeacher && <>· class code <span className="rounded-lg bg-mint-100 px-2 py-0.5">{cls.code}</span></>}</p>
        <h1 className="sm:mt-1 text-lg sm:text-2xl font-extrabold text-forest-900 tracking-tight">{cls.name}</h1>
        <p className="hidden sm:block mt-1 text-sm text-ink-soft">{cls.teacher.firstName} {cls.teacher.lastName}</p>
        {cls.description && <p className="hidden sm:block mt-3 text-sm text-ink-soft max-w-2xl">{cls.description}</p>}
        <details className="class-details mt-2 sm:hidden text-xs text-ink-soft">
          <summary className="cursor-pointer font-semibold text-forest-800">Class details</summary>
          <div className="class-details-content mt-2 space-y-1">
            <p>{cls.section}{isTeacher && <> · Class code: {cls.code}</>}</p>
            <p>{cls.teacher.firstName} {cls.teacher.lastName}</p>
            {cls.description && <p>{cls.description}</p>}
          </div>
        </details>
      </div>

      <div className="flex shrink-0 gap-1 border-b border-mint-100 pb-2" role="tablist" aria-label="Class sections">
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/dashboard/classes/${cls.id}?tab=${t.id}`}
            role="tab"
            aria-selected={tab === t.id}
            className={`min-w-0 flex-1 rounded-lg px-3 sm:flex-none sm:px-5 py-2 text-sm font-semibold transition-colors ${
              tab === t.id ? "bg-forest-800 text-white shadow-card" : "text-ink-soft hover:bg-mint-50 hover:text-forest-800"
            }`}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {tab === "stream" && (
        <div className={`dash-scroll hide-scrollbar ${announcements.length === 0 ? "flex flex-col gap-4" : "space-y-4"}`}>
          {isTeacher && <div className="shrink-0"><PostAnnouncement classId={cls.id}  /></div>}
          {announcements.length === 0 && <div className="grid flex-1 place-items-center text-center p-4"><p className="text-sm text-ink-soft">No announcements yet.</p></div>}
          {announcements.map((a) => (
            <article key={a.id} className="card p-6">
              <div className="flex items-center gap-3">
                <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-mint-100 text-forest-700">
                  <Icon name="campaign" className="" />
                </span>
                <div>
                  <p className="font-bold text-ink">{a.title}</p>
                  <p className="text-xs text-ink-soft">
                    <LocalDateTime value={a.createdAt} />
                  </p>
                </div>
              </div>
              <div className="mt-4 text-sm text-ink leading-relaxed" dangerouslySetInnerHTML={{ __html: a.body }} />
              {a.attachments.length > 0 && <ul className="mt-3 space-y-2" aria-label="Announcement files">
                {a.attachments.map((file) => <li key={file.id}>
                  <a href={`/api/attachments/${file.id}`} className="flex min-w-0 items-center gap-2 rounded-lg border border-mint-100 bg-mint-50 px-3 py-2 text-sm font-semibold text-forest-800 hover:bg-mint-100">
                    <Icon name="download" /><span className="min-w-0 truncate">{file.fileName}</span>
                  </a>
                </li>)}
              </ul>}
              {isTeacher && <div className="mt-4 flex justify-end"><ContentActions classId={cls.id} kind="announcements" item={{ id: a.id, title: a.title, body: a.body, attachments: a.attachments.map(file => ({ id: file.id, fileName: file.fileName })) }}  /></div>}
            </article>
          ))}
        </div>
      )}

      {tab === "classwork" && (
        <ClassworkPanel createAssignment={isTeacher && <CreateAssignment classId={cls.id}  compact />}
          createMaterial={isTeacher && <AddMaterial classId={cls.id}  compact />} assignments={
          <section className="flex min-h-0 flex-1 flex-col gap-3">
            <h2 className="sr-only">Assignments</h2>
            {assignments.length === 0 && <p className="grid flex-1 place-items-center p-4 text-center text-sm text-ink-soft">No assignments yet.</p>}
            <div className={`dash-scroll hide-scrollbar min-h-0 space-y-3 ${assignments.length ? "flex-1" : ""}`} tabIndex={assignments.length ? 0 : undefined} aria-label="Assignment list">
              {assignments.map((a) => (
                <article key={a.id} className="card p-4 sm:p-5">
                <Link href={`/dashboard/classes/${cls.id}/assignments/${a.id}`} className="flex items-center gap-3 hover:text-forest-800">
                  <span className="icon-chip bg-sky-50 text-sky-600"><Icon name="assignment" className="" /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-ink">{a.title}</p>
                    <p className="text-xs text-ink-soft mt-0.5">
                      due {a.dueAt ? <LocalDateTime value={a.dueAt} /> : "No due date"} · {a.points} pts
                    </p>
                  </div>
                  <Icon name="chevron_right" className=" text-ink-soft" />
                </Link>
                {isTeacher && <div className="mt-3 flex justify-end"><ContentActions classId={cls.id} kind="assignments" item={{ id: a.id, title: a.title, instructions: a.instructions, points: a.points, dueAt: a.dueAt?.toISOString(), attachments: a.attachments }}  /></div>}
                </article>
              ))}
            </div>
          </section>
        } materials={
          <section className="flex min-h-0 flex-1 flex-col gap-3">
            <h2 className="sr-only">Materials</h2>
            {materials.length === 0 && <p className="grid flex-1 place-items-center p-4 text-center text-sm text-ink-soft">No materials yet.</p>}
            <div className={`dash-scroll hide-scrollbar min-h-0 space-y-3 ${materials.length ? "flex-1" : ""}`} tabIndex={materials.length ? 0 : undefined} aria-label="Material list">
              {materials.map((m) => (
                <article key={m.id} className="card p-4 sm:p-5">
                <a href={m.url} target="_blank" rel="noreferrer" className="flex items-center gap-3 hover:text-forest-800">
                  <span className="icon-chip bg-violet-50 text-violet-600"><Icon name={String(m.kind === "link" ? "link" : m.kind === "video" ? "play_circle" : "description")} className="" /></span>
                  <div className="flex-1 min-w-0">
                    <p className="font-semibold text-ink">{m.title}</p>
                    <p className="text-xs text-ink-soft mt-0.5">{["link", "video"].includes(m.kind) ? "Link" : "File"}</p>
                  </div>
                </a>
                {isTeacher && <div className="mt-3 flex justify-end"><ContentActions classId={cls.id} kind="materials" item={{ id: m.id, title: m.title, url: m.url }}  /></div>}
                </article>
              ))}
            </div>
          </section>
        } />
      )}

      {tab === "schedule" && (
        <div className="dash-scroll hide-scrollbar">
          <ClassSchedule classId={cls.id} meetings={meetingSummaries} canEdit={isTeacher} />
        </div>
      )}

      {tab === "people" && (
        <div className="dash-scroll hide-scrollbar space-y-4">
          <section className="card p-4 sm:p-6">
            <h2 className="font-bold text-forest-900">Teacher</h2>
            <div className="mt-4 flex items-center gap-3">
              <span className="inline-flex shrink-0 items-center justify-center w-10 h-10 rounded-full bg-forest-800 text-white font-bold text-sm">
                {cls.teacher.firstName[0]}{cls.teacher.lastName[0]}
              </span>
              <div className="min-w-0">
                <p className="text-sm font-semibold text-ink">{cls.teacher.firstName} {cls.teacher.lastName}</p>
                <p className="text-xs text-ink-soft">{cls.teacher.email}</p>
              </div>
            </div>
          </section>
          <PeopleList classId={cls.id} currentUserId={user.id} teacher={isTeacher} 
            students={enrollments.map(({ user: student }) => ({ id: student.id, firstName: student.firstName, lastName: student.lastName, email: student.email }))} />
        </div>
      )}
    </div>
  );
}

