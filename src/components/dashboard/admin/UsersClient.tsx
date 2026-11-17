"use client";

import { useMemo, useState } from "react";
import Icon from "@/components/ui/Icon";
import ApproveButton from "./ApproveButton";
import AccountCard from "./AccountCard";

type UserRow = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  studentNumber: string | null;
  role: "STUDENT" | "TEACHER" | "ADMIN";
  approved: boolean;
  createdAt: string;
};

type Props = {
  users: UserRow[];
};

const ROLE_FILTERS = [
  { id: "ALL", label: "All" },
  { id: "TEACHER", label: "Teacher" },
  { id: "STUDENT", label: "Student" },
] as const;

export default function UsersClient({ users }: Props) {
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<string>("ALL");
  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return users.filter((u) => {
      if (u.role === "ADMIN") return false;
      if (roleFilter !== "ALL" && u.role !== roleFilter) return false;
      if (!q) return true;
      const name = `${u.firstName} ${u.lastName}`.toLowerCase();
      return name.includes(q) || u.email.toLowerCase().includes(q) || (u.role === "STUDENT" && !!u.studentNumber?.toLowerCase().includes(q));
    });
  }, [users, query, roleFilter]);

  return (
    <div className="admin-users-client flex flex-1 flex-col min-h-0 min-w-0 gap-3 overflow-hidden">
      <div className="users-toolbar shrink-0 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="relative min-w-0 w-full sm:flex-1 sm:max-w-md">
          <Icon name="search" className="absolute left-3 top-1/2 -translate-y-1/2 text-ink-soft text-lg pointer-events-none" />
          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search name, email or student ID"
            className="input-field !bg-white pl-10 py-2.5 text-sm"
            aria-label="Search users"
          />
        </div>
        <div className="flex shrink-0 gap-1.5" role="group" aria-label="Filter users by role">
          {ROLE_FILTERS.map((f) => (
            <button
              key={f.id}
              type="button"
              aria-pressed={roleFilter === f.id}
              onClick={() => setRoleFilter(f.id)}
              className={`flex-1 sm:flex-none whitespace-nowrap rounded-lg px-3 py-2 text-sm font-semibold transition-colors ${
                roleFilter === f.id
                  ? "bg-forest-800 text-white shadow-sm"
                  : "bg-white border border-mint-200 text-ink-soft hover:bg-mint-50 hover:text-forest-800"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      <div className="users-list-scroll min-h-0 flex-1 overflow-y-auto overflow-x-hidden overscroll-contain hide-scrollbar" tabIndex={0} role="region" aria-label="User accounts">
        <h2 className="sr-only">Student and teacher accounts</h2>
        {filtered.length ? <ul className="grid min-w-0 grid-cols-1 gap-3">
          {filtered.map(user => <li key={user.id} className="min-w-0"><AccountCard user={user} status={user.role === "TEACHER" && !user.approved ? <ApproveButton userId={user.id} /> : <span className="inline-flex rounded-full bg-mint-100 px-2.5 py-0.5 text-[11px] font-bold text-forest-800">Active</span>} /></li>)}
        </ul> : <div className="card grid h-full min-h-32 place-items-center p-6 text-center"><p className="text-sm text-ink-soft">No users match your search or filter.</p></div>}
      </div>

    </div>
  );
}



