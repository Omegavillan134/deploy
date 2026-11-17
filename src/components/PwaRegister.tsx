"use client";

import { useEffect } from "react";

export default function PwaRegister() {
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    if (process.env.NODE_ENV === "production") {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
      return;
    }
    navigator.serviceWorker.getRegistrations().then(async registrations => {
      const appWorkers = registrations.filter(registration =>
        [registration.active, registration.waiting, registration.installing].some(worker =>
          worker?.scriptURL === new URL("/sw.js", location.origin).href));
      const removed = await Promise.all(appWorkers.map(registration => registration.unregister()));
      if ("caches" in window) {
        const keys = await caches.keys();
        await Promise.all(keys.filter(key => key.startsWith("cvsu-lms-")).map(key => caches.delete(key)));
      }
      if (removed.some(Boolean) && navigator.serviceWorker.controller) location.reload();
    }).catch(() => {});
  }, []);
  return null;
}
