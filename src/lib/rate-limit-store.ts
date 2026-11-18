import { Prisma } from "@prisma/client";
import { db } from "./db";

export type RateLimitBucket = { keyHash: string; limit: number };
export type RateLimitReservation = { keyHash: string; resetAt: string };
export type RateLimitResult = { ok: boolean; retryAfterSec: number; unavailable?: boolean; release?: () => Promise<void> };

export async function consumeRateLimitBuckets(buckets: RateLimitBucket[], windowMs: number, refundable = false, runner: Pick<typeof db, "$queryRaw"> = db): Promise<RateLimitResult & { reservations?: RateLimitReservation[] }> {
  const rows = await runner.$queryRaw<{ ok: boolean; retryAfterSec: number; reservations?: RateLimitReservation[] }[]>(Prisma.sql`
    WITH requested ("keyHash", "maxCount") AS (
      VALUES ${Prisma.join(buckets.map(bucket => Prisma.sql`(${bucket.keyHash}, ${bucket.limit}::integer)`))}
    ), updated AS (
      INSERT INTO "RateLimitBucket" ("keyHash", "count", "resetAt")
      SELECT "keyHash", 1, statement_timestamp() + (${windowMs}::double precision * interval '1 millisecond')
      FROM requested ORDER BY "keyHash"
      ON CONFLICT ("keyHash") DO UPDATE SET
        "count" = CASE WHEN "RateLimitBucket"."resetAt" <= statement_timestamp() THEN 1
          ELSE LEAST("RateLimitBucket"."count" + 1, (SELECT "maxCount" + 1 FROM requested WHERE requested."keyHash" = EXCLUDED."keyHash")) END,
        "resetAt" = CASE WHEN "RateLimitBucket"."resetAt" <= statement_timestamp()
          THEN EXCLUDED."resetAt" ELSE "RateLimitBucket"."resetAt" END
      RETURNING "keyHash", "count", "resetAt"
    )
    SELECT bool_and(updated."count" <= requested."maxCount") AS "ok",
      json_agg(json_build_object('keyHash', updated."keyHash", 'resetAt', updated."resetAt")) AS "reservations",
      COALESCE(MAX(CASE WHEN updated."count" > requested."maxCount"
        THEN GREATEST(1, CEIL(EXTRACT(EPOCH FROM (updated."resetAt" - statement_timestamp())))) ELSE 0 END), 0)::integer AS "retryAfterSec"
    FROM updated JOIN requested USING ("keyHash")
  `);
  if (rows.length !== 1 || typeof rows[0].ok !== "boolean" || !Number.isInteger(rows[0].retryAfterSec)) throw new Error("Rate limit unavailable");
  const result = { ok: rows[0].ok, retryAfterSec: rows[0].retryAfterSec };
  if (!refundable || !result.ok) return result;
  const reservations = rows[0].reservations;
  if (!Array.isArray(reservations) || reservations.length !== buckets.length || new Set(reservations.map(r => r.keyHash)).size !== buckets.length || reservations.some(r => !buckets.some(b => b.keyHash === r.keyHash) || typeof r.resetAt !== "string" || !Number.isFinite(Date.parse(r.resetAt)))) throw new Error("Rate limit unavailable");
  return { ...result, reservations };
}

export async function releaseRateLimitReservations(reservations: RateLimitReservation[], runner: Pick<typeof db, "$executeRaw"> = db) {
  if (!reservations.length) return;
  await runner.$executeRaw(Prisma.sql`
    WITH requested ("keyHash", "resetAt") AS (
      VALUES ${Prisma.join(reservations.map(r => Prisma.sql`(${r.keyHash}, ${r.resetAt}::timestamptz)`))}
    ), locked AS MATERIALIZED (
      SELECT b."keyHash", b."count" FROM "RateLimitBucket" b JOIN requested r
      ON b."keyHash" = r."keyHash" AND b."resetAt" = r."resetAt"
      ORDER BY b."keyHash" FOR UPDATE OF b
    ), removed AS (
      DELETE FROM "RateLimitBucket" b USING locked l WHERE b."keyHash" = l."keyHash" AND l."count" = 1
    )
    UPDATE "RateLimitBucket" b SET "count" = b."count" - 1 FROM locked l
    WHERE b."keyHash" = l."keyHash" AND l."count" > 1
  `);
}

export async function removeExpiredRateLimitBuckets() {
  await db.$executeRaw`
    DELETE FROM "RateLimitBucket" WHERE "keyHash" IN (
      SELECT "keyHash" FROM "RateLimitBucket" WHERE "resetAt" <= statement_timestamp()
      ORDER BY "resetAt" LIMIT 100 FOR UPDATE SKIP LOCKED
    )
  `;
}
