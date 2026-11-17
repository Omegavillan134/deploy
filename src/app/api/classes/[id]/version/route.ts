import { getClassAccess } from "@/lib/class-access";
import { db } from "@/lib/db";
import { classContentVersion } from "@/lib/class-content-version";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, cls, isMember } = await getClassAccess((await params).id);
  if (!user || !cls || !isMember) return Response.json({ error: "Not found." }, { status: 404 });
  const content = await db.class.findUnique({ where: { id: cls.id }, select: {
    assignments: { select: { id: true, title: true, instructions: true, points: true, dueAt: true, attachments: { select: { id: true, fileName: true } } } },
    announcements: { select: { id: true, title: true, body: true, attachments: { select: { id: true, fileName: true } } } },
    materials: { select: { id: true, title: true, kind: true, url: true } },
    enrollments: { where: { user: { role: "STUDENT" } }, select: { userId: true, user: { select: { firstName: true, lastName: true, email: true } } } },
  } });
  if (!content) return Response.json({ error: "Not found." }, { status: 404 });
  return Response.json({ version: classContentVersion(content) }, { headers: { "Cache-Control": "private, no-store" } });
}
