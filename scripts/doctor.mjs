import { existsSync, readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import nextEnv from "@next/env";

const { loadEnvConfig } = nextEnv;

const production = process.argv.includes("--production") || process.env.NODE_ENV === "production";
if (production) process.env.NODE_ENV = "production";
loadEnvConfig(process.cwd(), !production, { info() {}, error() {} });
let errors = 0, warnings = 0;
const pass = message => console.log(`PASS ${message}`);
const fail = message => { errors++; console.log(`FAIL ${message}`); };
const warn = message => { warnings++; console.log(`WARN ${message}`); };
const requireValue = name => {
  const value = process.env[name]?.trim();
  if (!value || /change-me|replace-with|USER:PASSWORD@HOST/i.test(value)) { fail(`${name} is missing or a placeholder`); return null; }
  pass(`${name} is configured`);
  return value;
};

console.log(`LMS ${production ? "production" : "local"} configuration check; environment values are never printed.`);
Number(process.versions.node.split(".")[0]) === 24 ? pass("Node matches the declared 24.x runtime") : warn("Use the declared Node.js 24.x runtime for deployment");
for (const file of ["package.json", "package-lock.json", "prisma/schema.prisma", "prisma/apply-updates.sql", "src/app/layout.tsx", "src/app/error.tsx", "src/app/global-error.tsx", "src/app/not-found.tsx", "scripts/smoke-test.mjs"]) {
  existsSync(file) ? pass(`${file} exists`) : fail(`${file} is missing`);
}
const database = requireValue("DATABASE_URL");
if (database) {
  try { ["postgres:", "postgresql:"].includes(new URL(database).protocol) ? pass("Database URL has the expected PostgreSQL format") : fail("Database URL must use PostgreSQL"); }
  catch { fail("Database URL is invalid"); }
}
const secret = requireValue("NEXTAUTH_SECRET");
if (secret) secret.length >= 32 ? pass("Authentication secret meets the minimum length") : (production ? fail : warn)("Authentication secret must contain at least 32 characters in production");
const applicationUrl = requireValue("NEXTAUTH_URL");
if (applicationUrl) {
  try {
    const parsed = new URL(applicationUrl);
    if (parsed.username || parsed.password || !["http:", "https:"].includes(parsed.protocol)) fail("Application URL must be HTTP(S) without credentials");
    else if (production && (parsed.protocol !== "https:" || ["localhost", "127.0.0.1"].includes(parsed.hostname))) fail("Production application URL must use the public HTTPS hostname");
    else pass("Application URL has the expected format");
  } catch { fail("Application URL is invalid"); }
}
for (const name of ["NEXT_PUBLIC_TURNSTILE_SITE_KEY", "TURNSTILE_SECRET_KEY", "MAIL_WEBHOOK_URL", "MAIL_WEBHOOK_SECRET"]) {
  if (production) requireValue(name);
  else process.env[name]?.trim() ? pass(`${name} is configured locally`) : warn(`${name} must be configured in Vercel Production`);
}
if (production) {
  if ([process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY, process.env.TURNSTILE_SECRET_KEY].some(value => value && /^[123]x0{10}/.test(value))) fail("Production cannot use Turnstile test keys");
  if (process.env.ALLOW_DEVCODES === "true") warn("Disable development verification codes in Vercel; production code already ignores this flag");
  for (const relay of (process.env.MAIL_WEBHOOK_URL || "").split(",").map(value => value.trim()).filter(Boolean)) {
    try { if (new URL(relay).protocol !== "https:") fail("Production email relays require HTTPS"); }
    catch { fail("Email relay URL is invalid"); }
  }
}
const schema = readFileSync("prisma/schema.prisma", "utf8");
for (const model of ["User", "UserAgreement", "UserSettings", "AuthSession", "Device", "OtpCode", "PendingRegistration", "RateLimitBucket", "Class", "Assignment", "Submission", "Notification"]) {
  schema.includes(`model ${model} `) ? pass(`${model} is declared`) : fail(`${model} is missing`);
}
const ignored = readFileSync(".gitignore", "utf8");
ignored.includes(".env") && ignored.includes(".npm-cache") && ignored.includes(".next") ? pass("Private configuration and local build artifacts are gitignored") : fail("Private files or build artifacts need ignore rules");
let files = 0, previewFiles = 0;
const scan = directory => {
  for (const entry of readdirSync(directory, { withFileTypes: true })) {
    const file = path.join(directory, entry.name);
    if (entry.isDirectory()) scan(file);
    else if (/\.(ts|tsx)$/.test(entry.name)) {
      files++;
      if (/LOCAL_PREVIEW_ENABLED|cvsu_local_preview_role_3002|PREVIEW_ROLE_HEADER|previewRole/.test(readFileSync(file, "utf8"))) previewFiles++;
    }
  }
};
scan("src");
previewFiles ? fail("Preview-only code was found in the production source") : pass(`No local-preview bypass found in ${files} source files`);
console.log(`${errors} errors; ${warnings} warnings.`);
console.log("This checks local files and configuration; it does not verify Vercel settings or send email.");
process.exitCode = errors ? 1 : 0;
