"use client";

import Link from "next/link";
import Image from "next/image";
import InstallApp from "@/components/InstallApp";
import DropdownMenu from "@/components/ui/DropdownMenu";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import Icon from "@/components/ui/Icon";
import LogoutDialog from "./LogoutDialog";
import SessionGuard from "./SessionGuard";
import { useNotificationState } from "./NotificationState";
import { DashboardRole } from "./DashboardRole";
import LoadingLayoutMemory from "./LoadingLayoutMemory";

type Role = "STUDENT" | "TEACHER" | "ADMIN";

const nav: Record<Role, { href: string; label: string; icon: string }[]> = {
  STUDENT: [
    { href: "/dashboard", label: "Overview", icon: "dashboard" },
    { href: "/dashboard/classes", label: "My classes", icon: "school" },
    { href: "/dashboard/calendar", label: "Calendar", icon: "calendar_month" },
    { href: "/dashboard/notifications", label: "Notifications", icon: "notifications" },
    { href: "/dashboard/settings", label: "Settings", icon: "settings" },
  ],
  TEACHER: [
    { href: "/dashboard", label: "Overview", icon: "dashboard" },
    { href: "/dashboard/classes", label: "My classes", icon: "school" },
    { href: "/dashboard/calendar", label: "Calendar", icon: "calendar_month" },
    { href: "/dashboard/notifications", label: "Notifications", icon: "notifications" },
    { href: "/dashboard/settings", label: "Settings", icon: "settings" },
  ],
  ADMIN: [
    { href: "/dashboard", label: "Overview", icon: "dashboard" },
    { href: "/dashboard/admin/users", label: "Users", icon: "group" },
    { href: "/dashboard/calendar", label: "Calendar", icon: "calendar_month" },
    { href: "/dashboard/admin/holidays", label: "Holidays", icon: "event" },
    { href: "/dashboard/classes", label: "All classes", icon: "school" },
    { href: "/dashboard/notifications", label: "Notifications", icon: "notifications" },
    { href: "/dashboard/settings", label: "Settings", icon: "settings" },
  ],
};

export default function DashboardShell({
  user,
  children,
  rememberedDevice = false,
}: {
  user: { id: string; firstName: string; lastName: string; email: string; role: Role };
  children: ReactNode;
  rememberedDevice?: boolean;
}) {
  const pathname = usePathname();
  const { unreadCount: unread } = useNotificationState();
  const [open, setOpen] = useState(false);
  const [logoutOpen, setLogoutOpen] = useState(false);
  const menuPanel = useRef<HTMLDivElement>(null);
  const menuToggle = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    const toggle = menuToggle.current;
    const desktop = window.matchMedia("(min-width: 1024px)");
    const closeOnDesktop = () => { if (desktop.matches) setOpen(false); };
    closeOnDesktop();
    desktop.addEventListener("change", closeOnDesktop);
    menuPanel.current?.querySelector<HTMLButtonElement>("button")?.focus();
    return () => { desktop.removeEventListener("change", closeOnDesktop); toggle?.focus(); };
  }, [open]);

  useEffect(() => {
    if (open) document.body.style.overflow = "hidden";
    else document.body.style.overflow = "";
    return () => {
      document.body.style.overflow = "";
    };
  }, [open]);

  const logout = () => { setOpen(false); setLogoutOpen(true); };

  const isActive = (href: string) => href === "/dashboard"
    ? pathname === href || pathname === "/dashboard/assignments" || pathname === "/dashboard/grades"
    : pathname === href || pathname.startsWith(`${href}/`);

  const linkCls = (href: string) =>
    `flex items-center gap-3 rounded-xl px-3.5 py-2.5 text-[0.95rem] font-medium transition-colors ${
      isActive(href)
        ? "bg-forest-800 text-white shadow-card"
        : "text-ink-soft hover:bg-mint-50 hover:text-forest-800"
    }`;

  const closeAndNavigate = () => setOpen(false);

  return (
    <DashboardRole.Provider value={user.role}>
    <SessionGuard />
    <LoadingLayoutMemory key={`${user.id}:${user.role}`}>
    <div className="dashboard-shell fixed inset-0 h-dvh max-h-dvh min-w-0 bg-mint-50/40 overflow-hidden flex flex-col">
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-56 flex-col border-r border-mint-100 bg-white lg:flex h-dvh">
        <div className="flex h-16 items-center gap-3 px-6 border-b border-mint-100">
          <Link href="/dashboard" className="flex items-center gap-3">
          <Image src="/logo.png" alt="CVSU LMS" width={36} height={36} className="h-9 w-9 shrink-0 rounded-xl object-cover" />
          <span className="leading-tight">
            <span className="block font-extrabold text-forest-900">CVSU LMS</span>
          </span>
          </Link>
        </div>
        <nav className="flex-1 min-h-0 overflow-y-auto hide-scrollbar space-y-1 p-4" aria-label="Dashboard">
          {nav[user.role].filter((l) => l.href !== "/dashboard/settings").map((l) => (
            <Link key={l.href} href={l.href} aria-current={isActive(l.href) ? "page" : undefined} className={linkCls(l.href)}>
              <Icon name={String(l.icon)} className=" text-xl" />
              {l.label}
              {l.href === "/dashboard/notifications" && unread > 0 && (
                <span className="ml-auto rounded-full bg-forest-800 text-white text-[10px] font-bold px-2 py-0.5">
                  {unread}
                </span>
              )}
            </Link>
          ))}
        </nav>
        <div className="shrink-0 p-4">
          <Link href="/dashboard/settings" aria-current={isActive("/dashboard/settings") ? "page" : undefined} className={linkCls("/dashboard/settings")}>
            <Icon name="settings" className="text-xl" />
            Settings
          </Link>
          <div className="my-3 border-t border-mint-100" role="separator" />
          <div className="relative flex items-center gap-2 rounded-xl bg-mint-50 px-3 py-2.5">
            <span className="inline-flex items-center justify-center w-9 h-9 rounded-full bg-forest-800 text-white text-sm font-bold">
              {user.firstName[0]}
              {user.lastName[0]}
            </span>
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold text-ink">
                {user.firstName} {user.lastName}
              </p>
              <p className="truncate text-[11px] text-ink-soft">{user.role.toLowerCase()}</p>
            </div>
            <DropdownMenu
              trigger={<Icon name="more_vert" className="" />}
              items={[
                { kind: "action", label: "Log out", icon: "logout", onSelect: logout },
              ]}
            />
          </div>
        </div>
      </aside>

      {open && (
        <>
          <div
            className="fixed inset-0 z-[45] bg-black/25 backdrop-blur-[2px] lg:hidden"
            onClick={() => setOpen(false)}
            aria-hidden
          />
          <div ref={menuPanel} id="dashboard-menu" role="dialog" aria-modal="true" aria-label="Menu"
            onKeyDown={event => {
              if (event.key === "Escape") { event.preventDefault(); setOpen(false); }
              if (event.key !== "Tab") return;
              const items = menuPanel.current?.querySelectorAll<HTMLAnchorElement | HTMLButtonElement>("a[href], button:not(:disabled)");
              if (!items?.length) return;
              const first = items[0], last = items[items.length - 1];
              if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
              else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
            }} className="fixed inset-y-0 right-0 z-50 flex w-[min(100%,20rem)] flex-col border-l border-mint-100 bg-white shadow-float lg:hidden">
            <div className="flex items-center justify-between border-b border-mint-100 px-4 py-3">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-forest-800 text-sm font-bold text-white">
                  {user.firstName[0]}
                  {user.lastName[0]}
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-ink">
                    {user.firstName} {user.lastName}
                  </p>
                  <p className="truncate text-[11px] text-ink-soft">{user.role.toLowerCase()}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl p-2 text-forest-800 hover:bg-mint-50"
                aria-label="Close menu"
              >
                <Icon name="close" className="" />
              </button>
            </div>
            <nav className="flex-1 space-y-1 overflow-y-auto hide-scrollbar p-3" aria-label="Mobile dashboard">
              {nav[user.role].filter((l) => l.href !== "/dashboard/settings").map((l) => (
                <Link
                  key={l.href}
                  href={l.href} aria-current={isActive(l.href) ? "page" : undefined}
                  onClick={closeAndNavigate}
                  className={linkCls(l.href)}
                >
                  <Icon name={String(l.icon)} className=" text-xl" />
                  {l.label}
                  {l.href === "/dashboard/notifications" && unread > 0 && (
                    <span className="ml-auto rounded-full bg-forest-800 px-2 py-0.5 text-[10px] font-bold text-white">
                      {unread}
                    </span>
                  )}
                </Link>
              ))}
            </nav>
            <div className="border-t border-mint-100 p-3">
              <Link
                href="/dashboard/settings"
                onClick={closeAndNavigate}
                className={`${linkCls("/dashboard/settings")} mb-1`}
              >
                <Icon name="settings" className=" text-xl" />
                Settings
              </Link>
              <button
                type="button"
                onClick={logout}
                className="flex w-full items-center gap-3 rounded-xl px-4 py-2.5 text-sm font-medium text-ink-soft hover:bg-mint-50"
              >
                <Icon name="logout" className=" text-xl" /> Log out
              </button>
            </div>
          </div>
        </>
      )}

      <nav
        ref={element => { if (element) element.inert = open; }}
        aria-hidden={open || undefined}
        className={`dashboard-bottom-nav fixed bottom-0 left-0 right-0 z-40 flex items-stretch justify-around border-t border-mint-100 bg-white/95 backdrop-blur-xl lg:hidden ${open ? "invisible pointer-events-none select-none" : ""}`}
        aria-label="Mobile"
      >
        {nav[user.role].slice(0, 3).map((l) => (
          <Link
            key={l.href}
            href={l.href} aria-current={isActive(l.href) ? "page" : undefined}
            className={`min-w-0 flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-bold ${
              isActive(l.href) ? "text-forest-800" : "text-ink-soft"
            }`}
          >
            <span className="inline-flex h-7 w-8 items-center justify-center"><Icon name={String(l.icon)} className="text-[22px]" /></span>
            {l.label}
          </Link>
        ))}
        <Link
          href="/dashboard/notifications"
          aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
          className={`relative min-w-0 flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-bold ${
            isActive("/dashboard/notifications") ? "text-forest-800" : "text-ink-soft"
          }`}
        >
          <span className="relative inline-flex h-7 w-8 items-center justify-center">
            <Icon name="notifications" className=" text-[22px]" />
            {unread > 0 && (
              <span className="absolute -right-3 -top-1 inline-flex h-5 min-w-5 items-center justify-center rounded-full border-2 border-white bg-forest-800 px-1.5 text-[11px] font-extrabold leading-none text-white">{unread}</span>
            )}
          </span>
          Notifications
        </Link>
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          ref={menuToggle} aria-controls="dashboard-menu" aria-expanded={open}
          aria-label={open ? "Close menu" : "Open menu"}
          className={`flex flex-1 flex-col items-center gap-0.5 py-2 text-[10px] font-bold ${
            open ? "text-forest-800" : "text-ink-soft"
          }`}
        >
          <span className="inline-flex h-7 w-8 items-center justify-center"><Icon name="menu" className="text-[22px]" /></span>
          Menu
        </button>
      </nav>

      <main className="dashboard-main lg:pl-56 flex-1 min-h-0 min-w-0 overflow-hidden">
          <div className="dashboard-frame h-full w-full max-w-none mx-auto p-3 sm:p-4 lg:p-5 flex flex-col gap-3">
            
            <div className="dashboard-workspace min-w-0 flex-1 min-h-0 overflow-hidden">
              {children}
            </div>
          </div>
      </main>
      <LogoutDialog open={logoutOpen} onClose={() => setLogoutOpen(false)} rememberedDevice={rememberedDevice} />
      <InstallApp />
    </div>
    </LoadingLayoutMemory>
    </DashboardRole.Provider>
  );
}




