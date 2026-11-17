import { db } from "@/lib/db";
import { settingsAccess } from "@/lib/settings-access";
import { preferencesSchema } from "@/lib/settings";

export async function PATCH(req: Request) {
  const user = await settingsAccess();
  if (user instanceof Response) return user;
  const parsed = preferencesSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid preferences." }, { status: 400 });
  const saved = await db.userSettings.upsert({
    where: { userId: user.id },
    create: { userId: user.id, ...parsed.data }, update: parsed.data,
  });
  return Response.json({ ok: true, settings: {
    courseworkNotifications: saved.courseworkNotifications,
    announcementNotifications: saved.announcementNotifications,
    textSize: saved.textSize, reducedMotion: saved.reducedMotion,
    theme: saved.theme,
  } });
}
