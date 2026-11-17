import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { notify } from "@/lib/notify";

const schema = z
  .object({
    approved: z.boolean(),
  })
  .strict();

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const me = await getSessionUser();
  if (!me || me.role !== "ADMIN") return Response.json({ error: "Not found." }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid update." }, { status: 400 });
  const updated = await db.user.update({ where: { id: (await params).id }, data: { approved: parsed.data.approved } });

  if (parsed.data.approved === true)
    await notify(updated.id, "Account approved", "Your teacher account has been approved. You can now sign in.", "/login");

  return Response.json({ ok: true });
}
