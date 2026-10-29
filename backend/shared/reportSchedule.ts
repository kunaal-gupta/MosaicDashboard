export function reportLocalTime(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const value = (type: string) =>
    parts.find((part) => part.type === type)!.value;
  return {
    day: `${value("year")}-${value("month")}-${value("day")}`,
    time: `${value("hour")}:${value("minute")}`,
  };
}
export function validReportTimeZone(value: unknown): value is string {
  return value === "America/Edmonton" || value === "UTC";
}

/** Midnight of the report's local calendar day, including MDT/MST transitions. */
export function reportDayStart(now: Date, timeZone: string): Date {
  const day = reportLocalTime(now, timeZone).day;
  const target = Date.parse(`${day}T00:00:00Z`);
  let cursor = target;
  for (let n = 0; n < 3; n++) {
    const local = reportLocalTime(new Date(cursor), timeZone);
    cursor += target - Date.parse(`${local.day}T${local.time}:00Z`);
  }
  return new Date(cursor);
}
