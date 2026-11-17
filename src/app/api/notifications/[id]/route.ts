import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";

const schema = z.object({ read: z.boolean(), ids: z.array(z.string().min(1)).min(1).optional() }).strict();

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const user = await getSessionUser();
  if (!user) return Response.json({ error: "Not found." }, { status: 404 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid notification update." }, { status: 400 });
  const result = await db.notification.updateMany({
    where: { id: parsed.data.ids ? { in: Array.from(new Set([(await params).id, ...parsed.data.ids])) } : (await params).id, userId: user.id },
    data: { readAt: parsed.data.read ? new Date() : null },
  });
  if (!result.count) return Response.json({ error: "Not found." }, { status: 404 });
  return Response.json({ ok: true });
}
