import { Prisma } from "@prisma/client";
import { db } from "./db";

export type RateLimitBucket = { keyHash: string; limit: number };
export type RateLimitResult = { ok: boolean; retryAfterSec: number; unavailable?: boolean };

export async function consumeRateLimitBuckets(buckets: RateLimitBucket[], windowMs: number): Promise<RateLimitResult> {
  const rows = await db.$queryRaw<{ ok: boolean; retryAfterSec: number }[]>(Prisma.sql`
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
      COALESCE(MAX(CASE WHEN updated."count" > requested."maxCount"
        THEN GREATEST(1, CEIL(EXTRACT(EPOCH FROM (updated."resetAt" - statement_timestamp())))) ELSE 0 END), 0)::integer AS "retryAfterSec"
    FROM updated JOIN requested USING ("keyHash")
  `);
  if (rows.length !== 1 || typeof rows[0].ok !== "boolean" || !Number.isInteger(rows[0].retryAfterSec)) throw new Error("Rate limit unavailable");
  return rows[0];
}

export async function removeExpiredRateLimitBuckets() {
  await db.$executeRaw`
    DELETE FROM "RateLimitBucket" WHERE "keyHash" IN (
      SELECT "keyHash" FROM "RateLimitBucket" WHERE "resetAt" <= statement_timestamp()
      ORDER BY "resetAt" LIMIT 100 FOR UPDATE SKIP LOCKED
    )
  `;
}
