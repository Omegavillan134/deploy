import { z } from "zod";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { schoolDateTime } from "@/lib/calendar-date";

const schema = z.object({
  title: z.string().min(1).max(140),
  kind: z
    .enum(["CLASS", "HOMEWORK", "EXAM", "ACTIVITY", "PRESENTATION", "SCHOOL_EVENT"])
    .default("ACTIVITY"),
  date: z.string(),
  time: z.string().optional(),
  classId: z.string().optional(),
  description: z.string().max(2000).optional(),
});

export async function POST(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role === "STUDENT")
    return Response.json({ error: "Not found." }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid event." }, { status: 400 });
  const startsAt = schoolDateTime(parsed.data.date, parsed.data.time || "08:00");
  if (!startsAt) return Response.json({ error: "Choose a valid event date and time." }, { status: 400 });
  if (startsAt.getTime() <= Date.now())
    return Response.json({ error: "Choose a future date and time in Philippine time." }, { status: 400 });

   
  if (parsed.data.kind === "SCHOOL_EVENT" && user.role !== "ADMIN") {
    return Response.json(
      { error: "Only administrators can create school events." },
      { status: 403 }
    );
  }

  if (parsed.data.kind !== "SCHOOL_EVENT" && !parsed.data.classId)
    return Response.json({ error: "Choose a class for this event." }, { status: 400 });

  if (parsed.data.classId) {
    const cls = await db.class.findUnique({ where: { id: parsed.data.classId } });
    if (!cls || (cls.teacherId !== user.id && user.role !== "ADMIN"))
      return Response.json({ error: "Not found." }, { status: 404 });
  }

   
  const classId =
    parsed.data.kind === "SCHOOL_EVENT" ? null : (parsed.data.classId ?? null);

  const ev = await db.calendarEvent.create({
    data: {
      title: parsed.data.title,
      kind: parsed.data.kind,
      description: parsed.data.description,
      classId,
      createdById: user.id,
      startsAt,
    },
  });
  return Response.json({ ok: true, id: ev.id }, { status: 201 });
}
