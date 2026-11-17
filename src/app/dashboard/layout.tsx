import { redirect } from "next/navigation";
import { currentSession, getSessionUser } from "@/lib/auth/session";
import { db } from "@/lib/db";
import DashboardShell from "@/components/dashboard/DashboardShell";

import { normalizeSettings } from "@/lib/settings";
import SettingsAppearance from "@/components/dashboard/SettingsAppearance";
import NotificationState from "@/components/dashboard/NotificationState";
import { groupNotifications } from "@/lib/notification-groups";

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [unread, savedSettings, session] = await Promise.all([db.notification.findMany({
    where: { userId: user.id, readAt: null },
    select: { id: true, title: true, body: true, link: true, createdAt: true, readAt: true },
  }), db.userSettings.findUnique({ where: { userId: user.id } }), currentSession()]);
  const unreadGroups = groupNotifications(unread.map(n => ({ ...n,
    createdAt: n.createdAt.toISOString(), readAt: null,
    classId: n.link?.match(/^\/dashboard\/classes\/([^/?#]+)/)?.[1] ?? null,
  })), user.role === "TEACHER").map(({ key, ids }) => ({ key, ids }));

  const settings = normalizeSettings(savedSettings);

  return (
    <SettingsAppearance saved={settings}>
    <NotificationState key={user.id}  groups={unreadGroups}>
    <DashboardShell
      rememberedDevice={session?.userId === user.id && session.device?.userId === user.id && session.device.trusted === true}
      user={{
        id: user.id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        role: user.role,
      }}
      
    >
      {children}
    </DashboardShell>
    </NotificationState>
    </SettingsAppearance>
  );
}
