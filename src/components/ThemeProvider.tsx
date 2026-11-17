"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { isThemePreference, THEME_STORAGE_KEY, type ThemePreference } from "@/lib/theme";

const Context = createContext<{
  preference: ThemePreference;
  setPreference: (theme: ThemePreference) => void;
  setPreviewTheme: (theme: ThemePreference | null) => void;
} | null>(null);
export function useTheme() {
  const context = useContext(Context);
  if (!context) throw new Error("Theme controls are unavailable.");
  return context;
}
export default function ThemeProvider({ children }: { children: ReactNode }) {
  const [preference, setTheme] = useState<ThemePreference>("system");
  const [preview, setPreviewTheme] = useState<ThemePreference | null>(null);
  const [systemDark, setSystemDark] = useState(false);
  const [ready, setReady] = useState(false);
  const setPreference = useCallback((theme: ThemePreference) => {
    setTheme(theme);
    try { localStorage.setItem(THEME_STORAGE_KEY, theme); } catch {}
  }, []);
  useEffect(() => {
    try {
      const saved = localStorage.getItem(THEME_STORAGE_KEY);
      if (isThemePreference(saved)) setTheme(saved);
    } catch {}
    const media = window.matchMedia("(prefers-color-scheme: dark)");
    const updateSystem = () => setSystemDark(media.matches);
    const updateStorage = (event: StorageEvent) => {
      if (event.key === THEME_STORAGE_KEY || event.key === null) setTheme(isThemePreference(event.newValue) ? event.newValue : "system");
    };
    updateSystem(); setReady(true);
    media.addEventListener("change", updateSystem);
    window.addEventListener("storage", updateStorage);
    return () => {
      media.removeEventListener("change", updateSystem);
      window.removeEventListener("storage", updateStorage);
    };
  }, []);
  useEffect(() => {
    if (!ready) return;
    const effective = preview ?? preference;
    document.documentElement.dataset.lmsThemePreference = effective;
    document.documentElement.dataset.lmsTheme = effective === "system" ? systemDark ? "dark" : "light" : effective;
  }, [preference, preview, ready, systemDark]);
  return <Context.Provider value={{ preference, setPreference, setPreviewTheme }}>{children}</Context.Provider>;
}
