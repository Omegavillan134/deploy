import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

import NotificationsInbox from "@/components/dashboard/NotificationsInbox";



export default async function NotificationsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");
  
  const items = await db.notification.findMany({
    where: { userId: user.id }, orderBy: { createdAt: "desc" },
  });
  const withClasses = items.map(n => ({
    ...n, classId: n.link?.match(/^\/dashboard\/classes\/([^/?#]+)/)?.[1] ?? null,
  }));
  const classIds = Array.from(new Set(withClasses.flatMap(n => n.classId ? [n.classId] : [])));
  const classes = classIds.length ? await db.class.findMany({
    where: { id: { in: classIds } }, select: { id: true, name: true, section: true },
    orderBy: { name: "asc" },
  }) : [];
  return <NotificationsInbox 
    teacher={user.role === "TEACHER"}
    admin={user.role === "ADMIN"}
    classes={classIds.map(id => {
      const cls = classes.find(c => c.id === id);
      return { id, label: cls ? `${cls.name}${cls.section ? ` · ${cls.section}` : ""}` : "Unavailable class" };
    }).sort((a, b) => a.label.localeCompare(b.label))}
    items={withClasses.map(n => ({ id: n.id, title: n.title, body: n.body, link: n.link, classId: n.classId,
      createdAt: n.createdAt.toISOString(), readAt: n.readAt?.toISOString() ?? null }))} />;
}
