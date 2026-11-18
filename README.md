# CVSU LMS

Learning platform for Cavite State University, Carmona Campus.

## Local setup

Run commands from `se2-lms-v2`. Use Node.js 24 LTS and an existing Postgres database with the LMS schema.

```powershell
npm ci
Copy-Item .env.example .env
```

Fill in your private database, authentication, and email delivery values in `.env`, then run:

```powershell
npm run dev
```

Open http://127.0.0.1:3000. Do not overwrite an existing configured `.env` when updating the app.

## Checks

```powershell
npm run check
npm run build
```

`check` runs TypeScript, lint, and automated tests. `npm run doctor` checks local configuration without printing environment values. Use `npm run doctor -- --production` with the production environment to check its required settings.

After building, run a local production server and the read-only smoke checks:

```powershell
npm start -- --hostname 127.0.0.1 --port 3003
```

In another terminal:

```powershell
$env:BASE_URL = "http://127.0.0.1:3003"
$env:EXPECT_PRODUCTION = "true"
npm run test:smoke
```

The smoke checks load public pages, verify anonymous access restrictions, and check public assets and security headers. They do not create accounts, send email, change passwords, or write coursework.

## Vercel deployment

If you upload the parent folder to GitHub, select `se2-lms-v2` as the Vercel Root Directory. If the repository contains only this app, use the repository root. Build with `npm run build`.

Configure the values from `.env.example` in Vercel project settings. Supply real database credentials, a strong authentication secret, the deployed application URL, and the email webhook configuration. Keep `ALLOW_DEVCODES` disabled in deployment. Production ignores that flag even if it is accidentally enabled. Email relays must use HTTPS; production never falls back to logging email contents or verification codes.

New sign-ins use two persistent, HttpOnly cookies: the session token and a random browser binding. Both last seven days and require HTTPS in production. Network, browser-version, and language changes do not invalidate new sessions. Existing legacy sessions keep their previous checks until the next sign-in; sign in once after deploying this update to use the new binding. No database migration or account reset is required. Use one stable production hostname; localhost and different deployment hostnames have separate cookies.

The production service worker caches public assets only. Dashboard pages, sign-in pages, API responses, and account-specific page data stay on the network; offline navigation shows a reconnect message instead of a cached sign-in page.

For an existing database missing the settings, shared rate-limit, or pending-registration Student ID additions, apply the combined additive update before deploying code that reads it:

```powershell
npm run db:update
```

The single `prisma/apply-updates.sql` file combines the settings, rate-limit, Student ID, and policy-acceptance updates in one transaction. It is safe to repeat and preserves existing records. Skip it when these additions are already verified in the target database. Preserve existing `_prisma_migrations` history; do not use `migrate reset` or `db push` for routine deployment. Provision the full schema separately for a new empty database. Retired Attendance fields remain in the schema for compatibility; this release does not drop legacy tables or columns.

Commit source code, public assets, tests, the combined database update SQL file, configuration, and `package-lock.json`. Git ignores private environment files, installed dependencies, build output, local Vercel linkage, and generated screenshots. The separate `cvsu-lms-design` prototype stays local and is excluded by the parent folder's ignore file.

## Account settings

Names, school email, and role are read-only. Students without a Student ID can add it once through a confirmation dialog; a saved Student ID cannot be edited. Saved notification and appearance preferences persist across devices. Appearance changes preview immediately and persist when saved. Authentication and security messages remain enabled regardless of notification preferences.

The homepage and authentication pages follow the device theme by default. Signed-in users can choose Light, Dark, or System under Settings > Appearance. Saved account appearance also applies to public pages in the same browser. Icons are inline SVGs and image assets are served locally, so icon rendering does not require Wi-Fi while the local server is running. Database data and email verification still require internet access.

Assignment submissions and file changes close at the exact due time. Teachers can edit an assignment and extend its deadline using Philippine time to reopen submissions. Existing graded work remains locked.

## Admin account

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in your shell, then run `npm run db:admin`. Only school email addresses can register.

Verification codes last 10 minutes and can be used only once. Returning to the same account reuses its active code and original expiry. Resend becomes available after 600 seconds; the per-account timer continues across back navigation in the same tab without storing passwords or codes.

Class pages check for changes every 15 seconds while visible and online, and refresh their content when assignments, announcements, materials, or members change. Checks pause while a dialog or text field is active.

Logout offers a choice to remember or forget the current device. Passwords are always required; remembered devices can skip email verification. Forgetting a device revokes its trusted status and its associated sessions.

## Release verification

The deployable app is `se2-lms-v2`; preview folders are separate and contain no production bypass in this app. Use Node.js 24.x on Vercel and keep the committed lockfile. Run `npm ci`, `npm run check`, `npm run build`, and `npm audit --omit=dev` before a release.

Uploads are limited to 4 MB total per request to leave room for form fields under Vercel's function payload limit. Larger uploads require a separate direct-to-storage implementation.

The local `.env` is for development and is not copied to Vercel. Set the production database URL, a random authentication secret of at least 32 characters, the HTTPS application URL, and the HTTPS email webhook URL and secret in Vercel. Verify email delivery, sign-in, verification, remembered-device logout, and a class update on the deployed domain before inviting users. Local checks cannot confirm remote Vercel environment values or deliverability.

Authentication limits are shared in Neon through the RateLimitBucket table. If the counter table is missing, run `npm run db:update` before deployment. The combined update also adds settings and pending-registration Student ID support; it does not modify existing users, classes, notifications, or sessions. Counters use database time and atomic updates, remain effective across Vercel instances, and fail closed if storage is unavailable. Expired rows are removed in bounded batches during authentication traffic.

## Authentication abuse protection

Authentication allows up to 3 requests per account and browser/device within each endpoint's window: login 5 minutes, registration and verification 10 minutes, password recovery/reset and password changes 15 minutes. Verification codes also allow only 3 guesses. The broader IP safety limit is 60 requests in the same window so a shared campus Wi-Fi does not lock every student out after three attempts.

A random HttpOnly security cookie identifies a browser for 180 days and remains after logout. Wi-Fi changes do not reset its counter. Private browsing, another browser, or cleared cookies can change this identifier, so independent account and IP limits remain in place. Only keyed hashes are stored in the counter table; passwords, email addresses, and device IDs are not stored there. Counters are separate from remembered-device sign-in trust.

Cloudflare Turnstile replaces arithmetic CAPTCHA on sign-in, registration, email verification, code resend, and password recovery/reset. Create a Managed Turnstile widget for your production hostname. Configure `NEXT_PUBLIC_TURNSTILE_SITE_KEY` and `TURNSTILE_SECRET_KEY` in Vercel Production before building/redeploying. Set `NEXTAUTH_URL` to the same HTTPS production hostname. The site key is public and embedded at build time; the secret stays server-side. Production authentication is unavailable until both keys are configured. Keyless local development and the separate read-only preview remain available.

Device and IP limits run before the human check. Account attempts are counted only after the human check succeeds, so requests with missing or forged tokens cannot consume another account's allowance. Tokens are validated server-side for success, action and hostname. Production rejects Cloudflare's public test credentials. Cloudflare rejects expired or already-used tokens, and the form requests a new check after each request. The 10-minute email-code countdown remains separate from the 5-minute Turnstile token expiry. No CAPTCHA guarantees that all bots will be blocked; shared limits continue to apply even if a bot passes the human check.

## Privacy, terms, and cookies

Public notices are available at `/privacy` and `/terms`. The cookie notice explains security cookies and preference storage; its dismiss button is an acknowledgment, not agreement to the Terms. The homepage footer can reopen it.

New registrations require an unchecked-by-default Terms acceptance and Privacy Policy acknowledgment. Both registration endpoints validate the current versions from `src/lib/legal.ts`. Verified accounts record those versions and the server timestamp in `UserAgreement`, in the same transaction that creates the user. Existing accounts are not backfilled or treated as having accepted.

Apply `npm run db:update` to each target database before deploying this registration change. It adds `UserAgreement` without modifying existing records. The configured local Neon database has been updated; confirm Vercel uses that same database or apply the update to its target. No environment keys are needed for these pages or the cookie notice.

Deploy the privacy page before changing the Cloudflare widget to Invisible. Keep server-side Turnstile token validation enabled. Publishing the notice alone does not change the Cloudflare widget mode.

## Session expiry and successful sign-ins

The dashboard rechecks the session on navigation, browser focus, reconnection, visibility changes, and once per minute while visible. Only an explicit unauthorized session response returns the browser to login; offline and server failures do not trigger logout. Error pages also provide a Back to login link.

Password sign-in and sign-in code verification reserve the existing three-attempt failure budget atomically. Correct credentials release their own reservation without resetting earlier failures or a newer counter window. A separate request-volume budget remains charged, including for successful requests, to protect against floods. Registration and email-recovery request limits remain in place. This change needs no Prisma schema migration.
