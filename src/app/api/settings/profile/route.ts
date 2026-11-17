import { settingsAccess } from "@/lib/settings-access";
import { db } from "@/lib/db";
import { z } from "zod";
import { studentNumberSchema } from "@/lib/registration-identity";
import { rateLimit } from "@/lib/rate-limit";

const schema = z
  .object({ studentNumber: studentNumberSchema.unwrap().min(1, "Student ID is required") })
  .strict();

export async function PATCH(req: Request) {
  const user = await settingsAccess();
  if (user instanceof Response) return user;
  if (user.role !== "STUDENT")
    return Response.json({ error: "Only students can add a Student ID." }, { status: 403 });
  if (user.studentNumber?.trim())
    return Response.json({ error: "Your Student ID is already set and cannot be changed." }, { status: 403 });
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter a valid Student ID." }, { status: 400 });
  const limit = await rateLimit(JSON.stringify(["student-id", user.id]), 3, 15 * 60_000, { req });
  if (!limit.ok)
    return Response.json(
      {
        error: limit.unavailable
          ? "The service is temporarily unavailable. Please try again shortly."
          : "Too many attempts. Please try again later.",
      },
      { status: limit.unavailable ? 503 : 429, headers: { "Retry-After": String(limit.retryAfterSec) } },
    );
  try {
    const result = await db.user.updateMany({
      where: { id: user.id, role: "STUDENT", OR: [{ studentNumber: null }, { studentNumber: "" }] },
      data: { studentNumber: parsed.data.studentNumber },
    });
    if (result.count !== 1)
      return Response.json(
        { error: "Your Student ID is already set and cannot be changed." },
        { status: 409 },
      );
    return Response.json({ ok: true, studentNumber: parsed.data.studentNumber });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002")
      return Response.json(
        { error: "This Student ID cannot be used. Check it or contact an administrator." },
        { status: 409 },
      );
    return Response.json({ error: "Could not add your Student ID. Please try again." }, { status: 500 });
  }
}
