BEGIN;

CREATE TABLE IF NOT EXISTS "UserSettings" (
  "userId" TEXT NOT NULL PRIMARY KEY REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE,
  "courseworkNotifications" BOOLEAN NOT NULL DEFAULT TRUE,
  "announcementNotifications" BOOLEAN NOT NULL DEFAULT TRUE,
  "gradeEmails" BOOLEAN NOT NULL DEFAULT TRUE,
  "textSize" TEXT NOT NULL DEFAULT 'standard',
  "reducedMotion" BOOLEAN NOT NULL DEFAULT FALSE,
  "theme" TEXT NOT NULL DEFAULT 'system'
);
ALTER TABLE "UserSettings" ADD COLUMN IF NOT EXISTS "theme" TEXT NOT NULL DEFAULT 'system';

CREATE TABLE IF NOT EXISTS "RateLimitBucket" (
  "keyHash" TEXT NOT NULL PRIMARY KEY,
  "count" INTEGER NOT NULL CHECK ("count" >= 1),
  "resetAt" TIMESTAMPTZ(3) NOT NULL
);
CREATE INDEX IF NOT EXISTS "RateLimitBucket_resetAt_idx" ON "RateLimitBucket" ("resetAt");

ALTER TABLE "PendingRegistration" ADD COLUMN IF NOT EXISTS "studentNumber" TEXT;

COMMIT;
