const CACHE = "cvsu-lms-static-v4";
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("cvsu-lms-") && k !== CACHE).map((k) => caches.delete(k))))
  );
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== self.location.origin) return;
  if (["localhost", "127.0.0.1", "[::1]"].includes(url.hostname)) return;
  const asset = url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") ||
    ["/logo.png", "/favicon.png", "/apple-touch-icon.png"].includes(url.pathname);
  if (asset) {
    e.respondWith(
      caches.open(CACHE).then((cache) => cache.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
        if (res.ok) e.waitUntil(cache.put(e.request, res.clone()));
        return res;
      })))
    );
    return;
  }

  e.respondWith(
    fetch(e.request).catch(() => e.request.mode === "navigate"
      ? new Response("<!doctype html><html lang='en'><meta name='viewport' content='width=device-width,initial-scale=1'><title>CVSU LMS - Offline</title><body style='font-family:system-ui;padding:3rem;color:#1f2933;background:#f4faf4'><h1>You’re offline</h1><p>Reconnect to the internet and try again.</p><a href='/dashboard' style='color:#1b5e20'>Try again</a></body></html>", {
          status: 503, headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" },
        })
      : Response.error())
  );
});
