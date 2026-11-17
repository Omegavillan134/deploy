"use client";
import Script from "next/script";
import { useCallback, useEffect, useRef, useState } from "react";

type Turnstile = {
  render(element: HTMLElement, options: Record<string, unknown>): string;
  remove(id: string): void;
};
declare global { interface Window { turnstile?: Turnstile } }
const siteKey = process.env.NEXT_PUBLIC_TURNSTILE_SITE_KEY;
const required = Boolean(siteKey) || process.env.NODE_ENV === "production";

export function useHumanCheck() {
  const [token, setToken] = useState("");
  const [version, setVersion] = useState(0);
  const reset = useCallback(() => { setToken(""); setVersion(value => value + 1); }, []);
  return { token, setToken, version, reset, ready: !required || Boolean(token) };
}

export default function HumanCheck({ action, onToken }: { action: string; onToken: (token: string) => void }) {
  const host = useRef<HTMLDivElement>(null);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState(false);
  useEffect(() => {
    if (!loaded || !siteKey || !host.current || !window.turnstile) return;
    const api = window.turnstile;
    let id: string;
    try { id = api.render(host.current, {
      sitekey: siteKey, action, size: "flexible", theme: document.documentElement.dataset.lmsTheme === "dark" ? "dark" : "light",
      callback: (value: string) => { onToken(value); setError(false); },
      "expired-callback": () => onToken(""), "refresh-expired": "auto",
      "error-callback": () => { onToken(""); setError(true); },
    }); } catch { setError(true); onToken(""); return; }
    return () => { try { api.remove(id); } catch {} };
  }, [loaded, action, onToken]);
  if (!siteKey) return required ? <p role="alert" className="text-sm text-red-700">Security verification is temporarily unavailable. Please try again later.</p> : null;
  return <div className="min-w-0 space-y-2">
    <Script src="https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit" strategy="afterInteractive" onReady={() => setLoaded(true)} onError={() => setError(true)} />
    <div ref={host} className="min-w-0" />
    {error && <p role="alert" className="text-sm text-red-700">Could not load the security check. Reload the page to try again.</p>}
  </div>;
}

