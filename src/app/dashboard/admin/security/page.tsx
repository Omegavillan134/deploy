import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth/session";
import { redirect } from "next/navigation";
import SecurityTables from "@/components/dashboard/SecurityTables";
import { securityDisplay } from "@/lib/security-display";
import { RememberLoadingLayout } from "@/components/dashboard/LoadingLayoutMemory";

export default async function SecurityDashboardPage() {
  const user = await getSessionUser();
  if (!user || user.role !== "ADMIN") redirect("/dashboard");
  const [events, audits] = await Promise.all([
    db.securityEvent.findMany({ orderBy: { createdAt: "desc" } }),
    db.auditLog.findMany({ orderBy: { createdAt: "desc" } }),
  ]);
  const actorIds = [...new Set(audits.flatMap(audit => audit.actorId ? [audit.actorId] : []))];
  const actors = actorIds.length ? await db.user.findMany({
    where: { id: { in: actorIds } }, select: { id: true, email: true },
  }) : [];
  const emails = new Map(actors.map(actor => [actor.id, actor.email]));
  const stats = [
    { label: "Failed logins", types: ["FAILED_LOGIN"], color: "text-red-600" },
    { label: "Timeouts", types: ["ACCOUNT_LOCKED", "OTP_LOCKED", "RATE_LIMITED"], color: "text-amber-600" },
    { label: "Password resets", types: ["PASSWORD_RESET_SUCCESS"], color: "text-forest-800" },
  ];
  return <div className="security-page dash-page dash-screen min-w-0">
    <RememberLoadingLayout path="/dashboard/admin/security" counts={{ rows: events.length }} />
    <h1 className="dash-title">Security events</h1>
    <div className="security-stats grid shrink-0 grid-cols-3 gap-2 sm:gap-3">
      {stats.map(s => <div key={s.label} className="card p-3 sm:p-4 text-center">
        <p className={s.color + " text-2xl font-extrabold"}>{events.filter(e => s.types.includes(e.type)).length}</p>
        <p className="text-xs text-ink-soft mt-1">{s.label}</p>
      </div>)}
    </div>
    <SecurityTables events={events.map(e => ({ id: e.id, type: e.type, ip: e.ip ?? "Not recorded", ...securityDisplay(e.type, e.detail), createdAt: e.createdAt.toISOString() }))}
      audits={audits.map(a => ({ id: a.id, type: a.action, email: (a.actorId && emails.get(a.actorId)) || "Not recorded", ip: a.ip ?? "Not recorded", createdAt: a.createdAt.toISOString() }))} />
  </div>;
}

