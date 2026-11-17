import type { ReactNode } from "react";

export type AccountSummary = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  role: "STUDENT" | "TEACHER" | "ADMIN";
  studentNumber: string | null;
  createdAt: Date | string;
};

export default function AccountCard({ user, status }: { user: AccountSummary; status?: ReactNode }) {
  if (user.role === "ADMIN") return null;
  const name = `${user.firstName} ${user.lastName}`;
  const joined = new Date(user.createdAt);
  return <article aria-label={name} className="card flex h-full min-w-0 flex-col gap-4 p-4 sm:p-5">
    <div className="flex min-w-0 items-start justify-between gap-3">
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold text-ink-soft">Name</p>
        <h3 className="mt-1 break-words text-sm font-semibold text-ink [overflow-wrap:anywhere]">{name}</h3>
      </div>
      {status && <div className="shrink-0" aria-label="Account status">{status}</div>}
    </div>
    <dl className="grid min-w-0 grid-cols-2 gap-x-4 gap-y-4">
      <div className="col-span-2 min-w-0"><dt className="text-xs font-semibold text-ink-soft">Email</dt><dd className="mt-1 break-words text-sm text-ink-soft [overflow-wrap:anywhere]">{user.email}</dd></div>
      {user.role === "STUDENT" && <div className="col-span-2 min-w-0"><dt className="text-xs font-semibold text-ink-soft">Student ID</dt><dd className="mt-1 break-words text-sm text-ink-soft [overflow-wrap:anywhere]">{user.studentNumber?.trim() || "Not added"}</dd></div>}
      <div className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">Role</dt><dd className="mt-1 break-words text-sm text-ink-soft">{user.role}</dd></div>
      <div className="min-w-0"><dt className="text-xs font-semibold text-ink-soft">Joined</dt><dd className="mt-1 break-words text-sm text-ink-soft"><time dateTime={joined.toISOString()}>{joined.toLocaleDateString("en-PH", { timeZone: "Asia/Manila" })}</time></dd></div>
    </dl>
  </article>;
}
