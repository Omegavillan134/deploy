"use client";

import { createContext, useContext, useEffect, useRef, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import { readLoadingLayout, rememberLoadingLayout, type LoadingCounts } from "@/lib/loading-layout";

const Context = createContext<Map<string, LoadingCounts> | null>(null);

export default function LoadingLayoutMemory({ children }: { children: ReactNode }) {
  const cache = useRef(new Map<string, LoadingCounts>());
  return <Context.Provider value={cache.current}>{children}</Context.Provider>;
}

export function useLoadingCounts() {
  const cache = useContext(Context);
  const path = usePathname();
  return cache ? readLoadingLayout(cache, path) : {};
}

export function useRememberLoadingLayout(path: string, counts: LoadingCounts) {
  const cache = useContext(Context);
  const serialized = JSON.stringify(counts);
  useEffect(() => {
    if (cache) rememberLoadingLayout(cache, path, JSON.parse(serialized) as LoadingCounts);
  }, [cache, path, serialized]);
}

export function RememberLoadingLayout({ path, counts }: { path: string; counts: LoadingCounts }) {
  useRememberLoadingLayout(path, counts);
  return null;
}
