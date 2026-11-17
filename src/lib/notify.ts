import { db } from "@/lib/db";

type NotificationCategory = "ACCOUNT" | "COURSEWORK" | "ANNOUNCEMENT";
const preferenceField = (category: NotificationCategory) =>
  category === "COURSEWORK" ? "courseworkNotifications" : "announcementNotifications";

export async function notify(userId: string, title: string, body: string, link?: string, category: NotificationCategory = "ACCOUNT") {
  if (category !== "ACCOUNT") {
    const settings = await db.userSettings.findUnique({ where: { userId } });
    if (settings?.[preferenceField(category)] === false) return;
  }
  await db.notification.create({ data: { userId, title, body, link } });
}

export async function notifyMany(userIds: string[], title: string, body: string, link?: string, category: NotificationCategory = "ACCOUNT") {
  if (!userIds.length) return;
  let recipients = Array.from(new Set(userIds));
  if (category !== "ACCOUNT") {
    const disabled = await db.userSettings.findMany({
      where: { userId: { in: recipients }, [preferenceField(category)]: false },
      select: { userId: true },
    });
    const excluded = new Set(disabled.map(value => value.userId));
    recipients = recipients.filter(id => !excluded.has(id));
  }
  if (!recipients.length) return;
  await db.notification.createMany({
    data: recipients.map((userId) => ({ userId, title, body, link })),
  });
}

