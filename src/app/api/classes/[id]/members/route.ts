import { z } from "zod";
import { db } from "@/lib/db";
import { getClassAccess } from "@/lib/class-access";


const schema = z.discriminatedUnion("action", [
  z.object({ action: z.literal("leave") }).strict(),
  z.object({ action: z.literal("remove"), userId: z.string().min(1).max(128) }).strict(),
]);

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  
  const { user, cls, isTeacher, isMember } = await getClassAccess((await params).id);
  if (!user || !cls || !isMember) return Response.json({ error: "Class not found." }, { status: 404 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid membership action." }, { status: 400 });
  if (parsed.data.action === "leave" ? user.role !== "STUDENT" : !isTeacher) return Response.json({ error: "Action not allowed." }, { status: 403 });
  const userId = parsed.data.action === "leave" ? user.id : parsed.data.userId;
  if (userId === cls.teacherId) return Response.json({ error: "The class teacher cannot be removed." }, { status: 403 });
  const result = await db.enrollment.deleteMany({ where: { classId: cls.id, userId, user: { role: "STUDENT" } } });
  if (!result.count) return Response.json({ error: "Student not found in this class." }, { status: 404 });
  return Response.json({ ok: true });
}
