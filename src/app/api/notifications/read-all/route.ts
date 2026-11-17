import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Not found." }, { status: 404 });
  await db.notification.updateMany({ where: { userId: user.id, readAt: null }, data: { readAt: new Date() } });
  return Response.redirect(new URL("/dashboard/notifications", req.url), 303);
}
