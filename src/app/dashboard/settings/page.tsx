import { redirect } from "next/navigation";
import { getSessionUser, currentSession } from "@/lib/auth/session";
import { db } from "@/lib/db";

import { normalizeSettings } from "@/lib/settings";
import { deviceName } from "@/lib/device";
import SettingsClient from "@/components/dashboard/SettingsClient";

export default async function SettingsPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login");

  const [saved, sessions, devices, current] = await Promise.all([
    db.userSettings.findUnique({ where: { userId: user.id } }),
    db.authSession.findMany({ where: { userId: user.id, expiresAt: { gt: new Date() } },
      select: { id: true, createdAt: true, expiresAt: true, userAgent: true }, orderBy: { createdAt: "desc" } }),
    db.device.findMany({ where: { userId: user.id, trusted: true },
      select: { id: true, name: true, lastSeenAt: true }, orderBy: { lastSeenAt: "desc" } }),
    currentSession(),
  ]);
  return <SettingsClient  saved={normalizeSettings(saved)}
    user={{ firstName: user.firstName, lastName: user.lastName, email: user.email, role: user.role,
      studentNumber: user.studentNumber, approved: user.approved, hasPassword: !!user.passwordHash }}
    sessions={sessions.map(session => ({ id: session.id, name: session.userAgent ? deviceName(session.userAgent) : "Device not recorded",
      current: current?.userId === user.id && current.id === session.id,
      createdAt: session.createdAt.toISOString(), expiresAt: session.expiresAt.toISOString() }))}
    devices={devices.map(device => ({ ...device, lastSeenAt: device.lastSeenAt.toISOString() }))} />;
}
