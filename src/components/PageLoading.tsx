"use client";

import { usePathname } from "next/navigation";
import DashboardLoading from "./dashboard/DashboardLoading";
import { Skeleton } from "./ui/Skeleton";

export default function PageLoading() {
  const pathname = usePathname();
  if (pathname.startsWith("/dashboard")) return <div className="fixed inset-0 flex h-dvh overflow-hidden bg-mint-50/40">
    <div aria-hidden="true" className="hidden w-56 shrink-0 flex-col gap-5 border-r border-mint-100 bg-white p-5 lg:flex"><Skeleton className="mb-6 h-9 w-40" />{Array.from({ length: 6 }, (_, index) => <Skeleton key={index} className="h-10 w-full" />)}<Skeleton className="mt-auto h-14 w-full" /></div>
    <div className="min-w-0 flex-1 p-3 pb-20 sm:p-4 sm:pb-20 lg:p-5"><DashboardLoading /></div>
    <div aria-hidden="true" className="fixed inset-x-0 bottom-0 flex h-16 items-center justify-around border-t border-mint-100 bg-white lg:hidden">{Array.from({ length: 5 }, (_, index) => <Skeleton key={index} className="h-9 w-9" />)}</div>
  </div>;
  if (pathname !== "/") return <div className="flex min-h-dvh flex-col items-center justify-center gap-6 bg-mint-50/40 p-4" role="status" aria-label="Loading page" aria-busy="true"><div className="sr-only">Loading…</div><div aria-hidden="true" className="w-full max-w-md space-y-6"><Skeleton className="mx-auto h-14 w-48" /><div className="card space-y-5 p-6 sm:p-8"><Skeleton className="h-8 w-3/4" />{Array.from({ length: pathname === "/register" ? 5 : 2 }, (_, index) => <div key={index} className="space-y-2"><Skeleton className="h-3 w-24" /><Skeleton className="h-12 w-full" /></div>)}<Skeleton className="h-12 w-full" /></div><Skeleton className="mx-auto h-5 w-32" /></div></div>;
  return <div role="status" aria-label="Loading homepage" aria-busy="true" className="min-h-dvh bg-white"><span className="sr-only">Loading…</span><div aria-hidden="true"><div className="flex h-20 items-center justify-between border-b border-mint-100 px-5 sm:px-10"><Skeleton className="h-10 w-40" /><div className="flex gap-3"><Skeleton className="hidden h-10 w-24 sm:block" /><Skeleton className="h-10 w-24" /></div></div><div className="hero-wash"><div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 sm:px-10 lg:min-h-[36rem] lg:grid-cols-2 lg:items-center"><div className="space-y-7"><Skeleton className="h-4 w-3/4" /><Skeleton className="h-16 w-full" /><Skeleton className="h-16 w-4/5" /><Skeleton className="h-5 w-full" /><Skeleton className="h-5 w-5/6" /><div className="flex gap-3"><Skeleton className="h-12 w-36" /><Skeleton className="h-12 w-36" /></div></div><div className="card space-y-5 p-6"><Skeleton className="h-8 w-1/2" /><div className="grid grid-cols-2 gap-4"><Skeleton className="h-36" /><Skeleton className="h-36" /></div><Skeleton className="h-28 w-full" /></div></div></div></div></div>;
}
