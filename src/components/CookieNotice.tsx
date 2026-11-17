"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";

const storageKey = "cvsu-cookie-notice-v1";
const CookieContext = createContext<(() => void) | null>(null);

export function CookieNoticeButton() {
  const reopen = useContext(CookieContext);
  return <button type="button" className="inline-flex min-h-11 items-center underline underline-offset-4 hover:text-forest-800" onClick={() => reopen?.()}>Cookie notice</button>;
}

export default function CookieNotice({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();
  useEffect(() => {
    try { setOpen(localStorage.getItem(storageKey) !== "dismissed"); } catch { setOpen(true); }
    const sync = (event: StorageEvent) => { if (event.key === storageKey || event.key === null) setOpen(event.newValue !== "dismissed"); };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  const dismiss = () => {
    try { localStorage.setItem(storageKey, "dismissed"); } catch {}
    setOpen(false);
  };
  return <CookieContext.Provider value={() => setOpen(true)}>{children}{open && <section aria-label="Cookie notice" className={`fixed inset-x-3 z-[60] mx-auto max-w-xl rounded-xl border border-mint-200 bg-white p-4 text-ink shadow-float sm:inset-x-auto sm:right-5 sm:ml-5 sm:p-5 ${pathname.startsWith("/dashboard") ? "bottom-[calc(5.5rem+env(safe-area-inset-bottom))] lg:bottom-5" : "bottom-[max(12px,env(safe-area-inset-bottom))] sm:bottom-5"}`}>
    <h2 className="text-base font-bold text-forest-900">Cookies and storage</h2>
    <p className="mt-1 text-sm leading-relaxed">We use cookies for sign-in and security, and browser storage for your preferences. Read our <Link className="font-semibold text-forest-800 underline underline-offset-4" href="/privacy#cookies">Privacy Policy</Link> for details.</p>
    <div className="mt-3 flex justify-end"><button type="button" className="btn-primary btn-sm" onClick={dismiss}>Got it</button></div>
  </section>}</CookieContext.Provider>;
}
