const schoolTimeFormatter = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Asia/Manila", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
});

export function schoolTimeMinutes(date: Date) {
  const parts = schoolTimeFormatter.formatToParts(date);
  return Number(parts.find(part => part.type === "hour")!.value) * 60 + Number(parts.find(part => part.type === "minute")!.value);
}

export function clockMinutes(label: string): number | null {
  const match = label.trim().match(/^(\d{1,2})(?::(\d{2}))?\s*([ap])\.?\s*m\.?/i)
    ?? label.trim().match(/^(\d{1,2}):(\d{2})(?=\s|[–\u2014-]|$)/);
  if (!match) return null;
  let hour = Number(match[1]);
  const minute = Number(match[2] ?? 0);
  if (minute > 59) return null;
  if (match[3]) {
    if (hour < 1 || hour > 12) return null;
    hour = hour % 12 + (match[3].toLowerCase() === "p" ? 12 : 0);
  } else if (hour > 23) return null;
  return hour * 60 + minute;
}

type TimedCalendarItem = { startMinutes?: number; timeLabel?: string; kind?: string; allDay?: boolean };
export function sortCalendarItems<T extends TimedCalendarItem>(items: readonly T[]): T[] {
  const minute = (item: T) => {
    if (item.allDay || item.kind === "HOLIDAY" || /^all\s+day$/i.test(item.timeLabel?.trim() ?? "")) return -1;
    if (Number.isFinite(item.startMinutes) && item.startMinutes! >= 0 && item.startMinutes! < 1440) return item.startMinutes!;
    return clockMinutes(item.timeLabel ?? "") ?? 1440;
  };
  return items.map((item, index) => ({ item, index, minute: minute(item) }))
    .sort((a, b) => a.minute - b.minute || a.index - b.index)
    .map(entry => entry.item);
}
