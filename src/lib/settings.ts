import { z } from "zod";

export const defaultSettings = {
  courseworkNotifications: true,
  announcementNotifications: true,
  textSize: "standard" as "standard" | "large",
  reducedMotion: false,
  theme: "system" as "light" | "dark" | "system",
};
export type AccountSettings = typeof defaultSettings;
export const preferencesSchema = z.object({
  courseworkNotifications: z.boolean(),
  announcementNotifications: z.boolean(),
  textSize: z.enum(["standard", "large"]),
  reducedMotion: z.boolean(),
  theme: z.enum(["light", "dark", "system"]).default("system"),
}).strict();
export function normalizeSettings(value?: (Partial<Omit<AccountSettings, "textSize" | "theme">> & { textSize?: string; theme?: string }) | null): AccountSettings {
  return {
    courseworkNotifications: value?.courseworkNotifications ?? true,
    announcementNotifications: value?.announcementNotifications ?? true,
    textSize: value?.textSize === "large" ? "large" : "standard",
    reducedMotion: value?.reducedMotion ?? false,
    theme: value?.theme === "light" || value?.theme === "dark" ? value.theme : "system",
  };
}
export function resolveTheme(theme: AccountSettings["theme"], systemDark: boolean): "light" | "dark" {
  return theme === "system" ? systemDark ? "dark" : "light" : theme;
}
export function observeSystemTheme(media: {
  readonly matches: boolean;
  addEventListener(type: "change", listener: () => void): void;
  removeEventListener(type: "change", listener: () => void): void;
}, onChange: (dark: boolean) => void) {
  const update = () => onChange(media.matches);
  update(); media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}
export const passwordChangeSchema = z.object({
  currentPassword: z.string().min(1).max(1024),
  newPassword: z.string().min(10, "Password must be at least 10 characters").max(72)
    .refine(value => /[a-z]/.test(value) && /[A-Z]/.test(value) && /\d/.test(value),
      "Include uppercase, lowercase, and a number"),
  confirmPassword: z.string(),
}).strict().refine(data => data.newPassword === data.confirmPassword, {
  message: "The new passwords do not match.", path: ["confirmPassword"],
}).refine(data => data.currentPassword !== data.newPassword, {
  message: "Choose a different password.", path: ["newPassword"],
});
