export type ThemePreference = "light" | "dark" | "system";
export const THEME_STORAGE_KEY = "cvsu-lms-theme";
export function isThemePreference(value: unknown): value is ThemePreference {
  return value === "light" || value === "dark" || value === "system";
}
export const themeBootstrap = `(function(){var preference="system";try{var saved=localStorage.getItem("${THEME_STORAGE_KEY}");if(saved==="light"||saved==="dark"||saved==="system")preference=saved;}catch(e){}var root=document.documentElement;root.dataset.lmsThemePreference=preference;root.dataset.lmsTheme=preference==="system"?(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):preference;})();`;
