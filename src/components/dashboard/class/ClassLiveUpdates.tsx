"use client";
import { useEffect, useTransition } from "react";
import { useRouter } from "next/navigation";

export default function ClassLiveUpdates({ classId, initialVersion }: { classId: string; initialVersion: string }) {
  const router = useRouter();
  const [, startTransition] = useTransition();
  useEffect(() => {
    let version = initialVersion;
    let disposed = false;
    let inFlight = false;
    let request: AbortController | null = null;
    const editing = () => document.querySelector('dialog[open], [role="dialog"]') || document.activeElement?.matches('input, textarea, select, [contenteditable="true"]');
    const check = async () => {
      if (disposed || inFlight || document.hidden || !navigator.onLine || editing()) return;
      inFlight = true; request = new AbortController();
      try {
        const response = await fetch(`/api/classes/${encodeURIComponent(classId)}/version`, { cache: "no-store", signal: request.signal });
        if (disposed) return;
        if (response.status === 401 || response.status === 404) { startTransition(() => router.refresh()); return; }
        if (!response.ok) return;
        const data = await response.json();
        if (typeof data.version === "string" && data.version !== version && !disposed && !editing()) {
          version = data.version; startTransition(() => router.refresh());
        }
      } catch {} finally { inFlight = false; }
    };
    const wake = () => { void check(); };
    const timer = window.setInterval(wake, 15000);
    window.addEventListener("focus", wake);
    window.addEventListener("online", wake);
    document.addEventListener("visibilitychange", wake);
    return () => {
      disposed = true; request?.abort(); window.clearInterval(timer);
      window.removeEventListener("focus", wake); window.removeEventListener("online", wake); document.removeEventListener("visibilitychange", wake);
    };
  }, [classId, initialVersion, router]);
  return null;
}
