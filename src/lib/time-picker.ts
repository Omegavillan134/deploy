export function timeParts(value: string) {
  const [hour = 8, minute = 0] = value ? value.split(":").map(Number) : [];
  return { hour: String(hour % 12 || 12).padStart(2, "0"), minute: String(minute).padStart(2, "0"), period: hour >= 12 ? "PM" : "AM" };
}

export function timeValue(hour: string, minute: string, period: string) {
  return `${String(Number(hour) % 12 + (period === "PM" ? 12 : 0)).padStart(2, "0")}:${minute}`;
}

export function wrapWheelIndex(index: number, count: number) {
  return ((index % count) + count) % count;
}

export function displayTime(value: string) {
  if (!value) return "";
  const parts = timeParts(value);
  return `${parts.hour}:${parts.minute} ${parts.period}`;
}

export function timeMinutes(parts: ReturnType<typeof timeParts>) {
  return (Number(parts.hour) % 12 + (parts.period === "PM" ? 12 : 0)) * 60 + Number(parts.minute);
}

export function constrainTime(parts: ReturnType<typeof timeParts>, minimum: number) {
  const minutes = Math.min(1439, Math.max(minimum, timeMinutes(parts)));
  return timeParts(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
}

export function availableTimeOptions(parts: ReturnType<typeof timeParts>, minimum: number) {
  const offset = parts.period === "PM" ? 12 : 0;
  const hour = Number(parts.hour) % 12 + offset;
  return {
    hours: Array.from({ length: 12 }, (_, index) => String(12 - index).padStart(2, "0"))
      .filter((value) => (Number(value) % 12 + offset) * 60 + 59 >= minimum),
    minutes: Array.from({ length: 60 }, (_, index) => String(59 - index).padStart(2, "0"))
      .filter((value) => hour * 60 + Number(value) >= minimum),
  };
}
