"use client";

import { usePathname } from "next/navigation";
import { useEffect, useState, useCallback, useRef } from "react";
import Logo from "./Logo";
import Icon from "@/components/ui/Icon";

const SECTIONS = [
  { id: "home", label: "Home" },
  { id: "about", label: "About" },
  { id: "features", label: "Features" },
] as const;

function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return false;
  const headerOffset = 80;
  const y = el.getBoundingClientRect().top + window.scrollY - headerOffset;
  window.scrollTo({ top: Math.max(0, y), behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  return true;
}

export default function Navbar() {
  const pathname = usePathname();
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [activeId, setActiveId] = useState("home");
  const [mounted, setMounted] = useState(false);
  const scrollTarget = useRef<string | null>(null);
  const onHome = pathname === "/" || pathname === "";

  useEffect(() => setMounted(true), []);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    document.body.style.overflow = open ? "hidden" : "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  useEffect(() => {
    if (!onHome || !mounted) return;

    let frame = 0;
    const updateActive = () => {
      frame = 0;
      const target = scrollTarget.current;
      if (target) {
        const element = document.getElementById(target);
        if (element) {
          const targetY = Math.max(0, Math.min(
            element.getBoundingClientRect().top + window.scrollY - 80,
            document.documentElement.scrollHeight - window.innerHeight
          ));
          setActiveId(target);
          if (Math.abs(window.scrollY - targetY) > 2) return;
        }
        scrollTarget.current = null;
      }
      let current: string = "home";
      for (const section of SECTIONS) {
        const element = document.getElementById(section.id);
        if (element && element.getBoundingClientRect().top <= 88) current = section.id;
      }
      setActiveId(current);
    };
    const scheduleUpdate = () => {
      if (!frame) frame = requestAnimationFrame(updateActive);
    };
    const cancelNavigation = () => {
      scrollTarget.current = null;
      scheduleUpdate();
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "].includes(event.key)) cancelNavigation();
    };
    const onScrollEnd = () => {
      scrollTarget.current = null;
      scheduleUpdate();
    };
    scheduleUpdate();
    window.addEventListener("scroll", scheduleUpdate, { passive: true });
    window.addEventListener("resize", scheduleUpdate);
    window.addEventListener("scrollend", onScrollEnd);
    window.addEventListener("wheel", cancelNavigation, { passive: true });
    window.addEventListener("touchstart", cancelNavigation, { passive: true });
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener("scroll", scheduleUpdate);
      window.removeEventListener("resize", scheduleUpdate);
      window.removeEventListener("scrollend", onScrollEnd);
      window.removeEventListener("wheel", cancelNavigation);
      window.removeEventListener("touchstart", cancelNavigation);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onHome, mounted]);

  const goSection = useCallback(
    (id: string) => {
      setActiveId(id);
      setOpen(false);

      if (onHome) {
        scrollTarget.current = id;
        if (!scrollToId(id)) {
          requestAnimationFrame(() => scrollToId(id));
        }
        return;
      }

      sessionStorage.setItem("scrollTo", id);
      window.location.assign("/");
    },
    [onHome]
  );

  useEffect(() => {
    if (!onHome || !mounted) return;
    const id = sessionStorage.getItem("scrollTo");
    if (!id) return;
    sessionStorage.removeItem("scrollTo");
    setActiveId(id);
    scrollTarget.current = id;
    requestAnimationFrame(() => {
      scrollToId(id);
      setTimeout(() => scrollToId(id), 100);
    });
  }, [onHome, mounted]);

  const isActive = (id: string) => mounted && onHome && activeId === id;

  return (
    <>
    <div className="h-[72px]" aria-hidden="true" />
    <header
      className={`fixed inset-x-0 top-0 z-50 transition-all duration-300 ${
        scrolled ? "bg-white/90 backdrop-blur-xl shadow-card" : "bg-white/60 backdrop-blur-sm"
      }`}
    >
      <nav
        className="mx-auto max-w-7xl px-4 sm:px-6 h-[72px] flex items-center justify-between"
        aria-label="Main"
      >
        <Logo />
        <div className="hidden lg:flex items-center gap-8">
          {SECTIONS.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => goSection(s.id)}
              aria-current={isActive(s.id) ? "location" : undefined}
              className={`relative min-h-11 pb-1 text-base font-semibold transition-colors ${
                isActive(s.id) ? "text-forest-800" : "text-ink-soft hover:text-forest-800"
              }`}
            >
              {s.label}
              {isActive(s.id) ? (
                <span
                  className="absolute left-0 right-0 -bottom-0.5 h-[2.5px] rounded-full bg-forest-700"
                  aria-hidden
                />
              ) : null}
            </button>
          ))}
        </div>
        <div className="hidden lg:flex items-center gap-3">
          <a href="/login" className="btn-outline btn-sm min-h-11 !rounded-xl bg-white">
            Log in
          </a>
          <a href="/register" className="btn-primary btn-sm min-h-11 !rounded-xl">
            Register
          </a>
        </div>
        <button
          type="button"
          className="lg:hidden inline-flex shrink-0 items-center justify-center w-11 h-11 rounded-xl text-forest-800 hover:bg-mint-50"
          onClick={() => setOpen(!open)}
          aria-expanded={open}
          aria-label="Toggle menu"
        >
          <Icon name={open ? "close" : "menu"} />
        </button>
      </nav>

      {open ? (
        <>
          <div
            className="fixed inset-0 z-40 bg-black/20 backdrop-blur-[2px] lg:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div className="fixed inset-x-0 top-[72px] z-50 max-h-[calc(100dvh-72px)] overflow-y-auto hide-scrollbar border-t border-mint-100 bg-white/95 px-4 py-3 shadow-card backdrop-blur-xl lg:hidden">
            {SECTIONS.map((s) => (
              <button
                key={s.id}
                type="button"
                onClick={() => goSection(s.id)}
                aria-current={isActive(s.id) ? "location" : undefined}
                className={`block w-full text-left rounded-xl px-4 py-3 text-base font-medium hover:bg-mint-50 hover:text-forest-800 ${
                  isActive(s.id) ? "text-forest-800 bg-mint-50" : "text-ink"
                }`}
              >
                {s.label}
              </button>
            ))}
            <div className="flex gap-3 pt-3">
              <a
                href="/login"
                onClick={() => setOpen(false)}
                className="btn-outline btn-sm flex-1 !rounded-xl"
              >
                Log in
              </a>
              <a
                href="/register"
                onClick={() => setOpen(false)}
                className="btn-primary btn-sm flex-1 !rounded-xl"
              >
                Register
              </a>
            </div>
          </div>
        </>
      ) : null}
    </header>
    </>
  );
}
