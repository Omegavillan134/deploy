const hourFormatter = new Intl.DateTimeFormat("en-US", {
  timeZone: "Asia/Manila",
  hour: "numeric",
  hourCycle: "h23",
});

 
export function timeGreeting(date = new Date()): "Good morning" | "Good afternoon" | "Good evening" {
  const h = Number(hourFormatter.format(date));
  if (h < 12) return "Good morning";
  if (h < 18) return "Good afternoon";
  return "Good evening";
}

export function welcomeLine(firstName: string, lastName: string, date = new Date()) {
  const name = `${firstName} ${lastName}`.trim();
  return name ? `${timeGreeting(date)}, ${name}!` : `${timeGreeting(date)}!`;
}
