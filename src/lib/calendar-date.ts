const schoolDateFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Manila",
  year: "numeric", month: "2-digit", day: "2-digit",
});

export function schoolDateKey(date = new Date()) {
  const parts = schoolDateFormatter.formatToParts(date);
  const value = (type: string) => parts.find((part) => part.type === type)!.value;
  return `${value("year")}-${value("month")}-${value("day")}`;
}

 
export function calendarDateFromKey(key: string) {
  const [year, month, day] = key.split("-").map(Number);
  return new Date(year, month - 1, day);
}

export function isRecurringHoliday(date: Date, month: number, day: number) {
  return date.getMonth() + 1 === month && date.getDate() === day;
}

export function schoolDateTime(date: string, time: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) return null;
  const instant = new Date(`${date}T${time}:00+08:00`);
  if (!Number.isFinite(instant.getTime()) || schoolDateKey(instant) !== date) return null;
  return instant;
}

export function isFutureSchoolDateTime(date: string, time: string, now = new Date()) {
  const instant = schoolDateTime(date, time);
  return !!instant && instant.getTime() > now.getTime();
}

export function minimumSchoolTime(date: string, now = new Date()) {
  if (!date || date > schoolDateKey(now)) return 0;
  if (date < schoolDateKey(now)) return 1440;
  const midnight = schoolDateTime(date, "00:00")!;
  return Math.floor((now.getTime() - midnight.getTime()) / 60_000) + 1;
}
