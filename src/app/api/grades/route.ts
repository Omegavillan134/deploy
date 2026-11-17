import { getSessionUser } from "@/lib/auth/session";
import { decodeGradeCursor, gradeQuerySchema, loadStudentGrades } from "@/lib/student-grades";

export async function GET(req: Request) {
  const user = await getSessionUser();
  if (!user || user.role !== "STUDENT") return Response.json({ error: "Not found." }, { status: 404 });
  const parsed = gradeQuerySchema.safeParse(Object.fromEntries(new URL(req.url).searchParams));
  if (!parsed.success || (parsed.data.cursor && !decodeGradeCursor(parsed.data.cursor))) return Response.json({ error: "Invalid grade filters." }, { status: 400 });
  try { return Response.json(await loadStudentGrades(user.id, parsed.data), { headers: { "Cache-Control": "private, no-store" } }); }
  catch { return Response.json({ error: "Could not load your grades. Please try again." }, { status: 503 }); }
}
