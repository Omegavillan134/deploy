"use client";
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import type { AccountSettings } from "@/lib/settings";
import { useTheme } from "@/components/ThemeProvider";

type Appearance = Pick<AccountSettings, "textSize" | "reducedMotion" | "theme">;
const Context = createContext<{ preview: (value: Appearance) => void; reset: () => void }>({ preview: () => {}, reset: () => {} });
export const useSettingsAppearance = () => useContext(Context);
export default function SettingsAppearance({ saved, children }: { saved: Appearance; children: ReactNode }) {
  const [appearance, setAppearance] = useState(saved);
  const { setPreference, setPreviewTheme } = useTheme();
  const reset = useCallback(() => setAppearance(saved), [saved]);
  const preview = useCallback((value: Appearance) => setAppearance(value), []);
  useEffect(() => { setAppearance(saved); }, [saved]);
  useEffect(() => { setPreference(saved.theme); }, [saved.theme, setPreference]);
  useEffect(() => {
    setPreviewTheme(appearance.theme);
    return () => setPreviewTheme(null);
  }, [appearance.theme, setPreviewTheme]);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.lmsTextSize = appearance.textSize;
    root.dataset.lmsReducedMotion = String(appearance.reducedMotion);
    return () => { delete root.dataset.lmsTextSize; delete root.dataset.lmsReducedMotion; };
  }, [appearance]);
  return <Context.Provider value={{ preview, reset }}>
    <div className="contents" data-lms-saved-theme={saved.theme}>{children}</div>
  </Context.Provider>;
}
