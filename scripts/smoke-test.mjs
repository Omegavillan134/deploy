const base = new URL(process.env.BASE_URL || "http://127.0.0.1:3000");
if (!["http:", "https:"].includes(base.protocol) || base.username || base.password) throw new Error("Use an HTTP(S) base URL without credentials.");
let passed = 0, failed = 0;
const check = (label, condition) => { condition ? passed++ : failed++; console.log(`${condition ? "PASS" : "FAIL"} ${label}`); };
const request = async path => {
  const response = await fetch(new URL(path, base), { redirect: "manual", signal: AbortSignal.timeout(20000), headers: { "Cache-Control": "no-cache" } });
  const text = (response.headers.get("content-type") || "").includes("text") || (response.headers.get("content-type") || "").includes("json") ? await response.text() : "";
  return { response, text };
};
const privateContent = text => /postgres(?:ql)?:\/\/|DATABASE_URL|NEXTAUTH_SECRET|TURNSTILE_SECRET_KEY|PrismaClient(?:Initialization|KnownRequest)Error/.test(text);
const loginRedirect = ({ response, text }) => {
  const location = response.headers.get("location");
  if (location && [301, 302, 303, 307, 308].includes(response.status)) {
    const target = new URL(location, base);
    return target.origin === base.origin && target.pathname === "/login";
  }
  return response.status === 200 && (/NEXT_REDIRECT;(?:replace|push);\/login;/.test(text) || /<meta[^>]+http-equiv="refresh"[^>]+content="0;url=\/login"/i.test(text));
};

console.log("Read-only LMS smoke checks; no accounts, emails, or coursework will be created.");
try {
  let home = "";
  for (const path of ["/", "/login", "/register", "/forgot-password"]) {
    const result = await request(path);
    if (path === "/") home = result.text;
    check(`${path} loads`, result.response.status === 200 && result.text.includes("<h1"));
    check(`${path} does not expose database or environment details`, !privateContent(result.text));
    check(`${path} has security headers`, result.response.headers.get("x-content-type-options") === "nosniff" && result.response.headers.get("x-frame-options") === "DENY");
    if (process.env.EXPECT_PRODUCTION === "true") check(`${path} uses production CSP`, !(result.response.headers.get("content-security-policy") || "").includes("unsafe-eval"));
  }
  for (const path of ["/dashboard", "/dashboard/admin/users", "/dashboard/admin/security", "/dashboard/admin/holidays", "/dashboard/classes", "/dashboard/calendar", "/dashboard/notifications", "/dashboard/settings", "/dashboard/grades", "/dashboard?previewRole=ADMIN", "/dashboard?preview=teacher"]) {
    const result = await request(path);
    check(`${path} requires sign-in`, loginRedirect(result));
    check(`${path} does not expose internal errors`, !privateContent(result.text));
  }
  for (const [path, expected] of [["/api/auth/me", 401], ["/api/auth/me?previewRole=ADMIN", 401], ["/api/notifications", 404], ["/api/grades", 404]]) {
    const result = await request(path);
    check(`${path} denies anonymous access`, result.response.status === expected);
    check(`${path} does not expose internal details`, !privateContent(result.text));
    check(`${path} prevents public caching`, (result.response.headers.get("cache-control") || "").includes("no-store"));
  }
  for (const path of ["/.env", "/.env.local", "/prisma/schema.prisma"]) {
    const result = await request(path);
    check(`${path} is not publicly served`, result.response.status === 404 && !privateContent(result.text));
  }
  const logo = await request("/logo.png");
  check("local logo is available", logo.response.status === 200 && (logo.response.headers.get("content-type") || "").startsWith("image/"));
  const fonts = new Set();
  for (const match of home.matchAll(/<link\b[^>]*href="([^"]+\.css(?:\?[^"]*)?)"[^>]*>/g)) {
    const stylesheet = new URL(match[1], base);
    check("stylesheet is served by the LMS", stylesheet.origin === base.origin);
    if (stylesheet.origin !== base.origin) continue;
    const css = await request(stylesheet.pathname + stylesheet.search);
    check("bundled stylesheet loads", css.response.status === 200);
    for (const font of css.text.matchAll(/url\(["']?([^\s"')]+\.woff2(?:\?[^\s"')]+)?)["']?\)/g)) fonts.add(new URL(font[1], stylesheet).href);
  }
  check("bundled font references exist", fonts.size > 0);
  for (const font of fonts) {
    const url = new URL(font);
    check("font is served by the LMS", url.origin === base.origin);
    if (url.origin === base.origin) check("bundled font loads", (await request(url.pathname + url.search)).response.status === 200);
  }
  const worker = await request("/sw.js");
  check("service worker is available", worker.response.status === 200);
  check("service worker is revalidated", /max-age=0/.test(worker.response.headers.get("cache-control") || ""));
} catch {
  check("smoke requests complete without connection errors", false);
}
console.log(`${passed} passed; ${failed} failed.`);
process.exitCode = failed ? 1 : 0;
