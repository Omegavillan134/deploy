"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { sessionHasExpired } from "@/lib/session-status";

export default function SessionGuard() {
  const pathname = usePathname();
  useEffect(() => {
    let disposed = false;
    let pending = false;
    let controller: AbortController | null = null;
    const check = async () => {
      if (disposed || pending || document.hidden || !navigator.onLine) return;
      pending = true;
      controller = new AbortController();
      const timeout = window.setTimeout(() => controller?.abort(), 10000);
      try {
        if (await sessionHasExpired(controller.signal) && !disposed) window.location.replace("/login?reason=session-expired");
      } finally { window.clearTimeout(timeout); pending = false; }
    };
    const wake = () => { void check(); };
    wake();
    const timer = window.setInterval(wake, 60000);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      disposed = true; controller?.abort(); window.clearInterval(timer);
      window.removeEventListener("focus", wake); window.removeEventListener("online", wake);
      document.removeEventListener("visibilitychange", wake);
    };
  }, [pathname]);
  return null;
}
