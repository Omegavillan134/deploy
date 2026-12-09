import { z } from "zod";
import { db } from "@/lib/db";
import { getClassAccess } from "@/lib/class-access";

const dateKey = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const timeKey = z.string().regex(/^(?:[01]\d|2[0-3]):[0-5]\d$/);

const schema = z.object({
  date: dateKey,
  startTime: timeKey,
  endTime: timeKey,
  recurring: z.boolean().default(true),
  until: dateKey.optional().nullable(),
});

const toUtcDate = (key: string) => new Date(`${key}T00:00:00.000Z`);

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, cls, isTeacher } = await getClassAccess((await params).id);
  if (!user || !cls || !isTeacher) return Response.json({ error: "Not found." }, { status: 404 });

  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Choose a valid date and time." }, { status: 400 });

  const { date, startTime, endTime, recurring } = parsed.data;
  const until = parsed.data.until || null;

  if (endTime <= startTime) return Response.json({ error: "The end time must be after the start time." }, { status: 400 });
  if (recurring && until && until < date) return Response.json({ error: "The repeat limit must be on or after the class date." }, { status: 400 });

  const startsOn = toUtcDate(date);
  const meeting = await db.classMeeting.create({
    data: {
      classId: cls.id,
      dayOfWeek: startsOn.getUTCDay(),
      startTime,
      endTime,
      recurring,
      startsOn,
      endsOn: recurring && until ? toUtcDate(until) : null,
    },
  });
  return Response.json({ ok: true, id: meeting.id }, { status: 201 });
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { user, cls, isTeacher } = await getClassAccess((await params).id);
  if (!user || !cls || !isTeacher) return Response.json({ error: "Not found." }, { status: 404 });

  const body = await req.json().catch(() => ({}));
  const id = typeof body?.id === "string" ? body.id : "";
  if (!id) return Response.json({ error: "Missing schedule." }, { status: 400 });

  await db.classMeeting.deleteMany({ where: { id, classId: cls.id } });
  return Response.json({ ok: true });
}
