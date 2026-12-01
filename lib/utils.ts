export function cn(...c: Array<string | false | null | undefined>) {
  return c.filter(Boolean).join(" ");
}

/** Today's date (YYYY-MM-DD) in the given timezone. */
export function todayIn(tz: string, now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export function greetingFor(tz: string, now = new Date()): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false }).format(now)) % 24;
  if (h < 12) return "Good Morning";
  if (h < 17) return "Good Afternoon";
  return "Good Evening";
}

export function timeOfDaySeconds(value: string | null): number | null {
  if (!value) return null;
  const match = /^([01]\d|2[0-3]):([0-5]\d)(?::([0-5]\d))?$/.exec(value);
  if (!match) return null;
  return Number(match[1]) * 3600 + Number(match[2]) * 60 + Number(match[3] ?? 0);
}

export function secondsInTimezone(date: Date, timezone: string): number {
  if (!(date instanceof Date) || !Number.isFinite(date.getTime())) return NaN;
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: timezone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(date);
  const value = (type: Intl.DateTimeFormatPartTypes) => Number(parts.find((part) => part.type === type)?.value ?? 0);
  return (value("hour") % 24) * 3600 + value("minute") * 60 + value("second");
}

/** Formats a backend time value ("09:12:33", "2026-11-11 09:12:33" or ISO) as 09:12 AM. */
export function formatTime(value: string | null, tz: string): string {
  if (!value) return "—";
  const hhmm = /^(\d{1,2}):(\d{2})(?::\d{2})?$/.exec(value.trim());
  if (hhmm) return to12h(Number(hhmm[1]), Number(hhmm[2]));
  const hasZone = /(Z|[+-]\d{2}:?\d{2})$/.test(value);
  const d = new Date(hasZone ? value : value.replace(" ", "T"));
  if (isNaN(d.getTime())) return value;
  if (!hasZone) {
    // No timezone in the string: show the clock time exactly as stored.
    return to12h(d.getHours(), d.getMinutes());
  }
  return new Intl.DateTimeFormat("en-IN", { timeZone: tz, hour: "2-digit", minute: "2-digit", hour12: true }).format(d).toUpperCase();
}

function to12h(h: number, m: number) {
  const ap = h >= 12 ? "PM" : "AM";
  const hh = h % 12 === 0 ? 12 : h % 12;
  return `${String(hh).padStart(2, "0")}:${String(m).padStart(2, "0")} ${ap}`;
}

export function formatDate(ymd: string | null): string {
  if (!ymd) return "—";
  const d = new Date(`${ymd}T00:00:00`);
  if (isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString("en-IN", { weekday: "short", day: "2-digit", month: "short", year: "numeric" });
}

export function monthKey(ymd: string | null): string | null {
  return ymd ? ymd.slice(0, 7) : null;
}

export function monthLabel(key: string): string {
  const [y, m] = key.split("-").map(Number);
  return new Date(y, m - 1, 1).toLocaleDateString("en-IN", { month: "long", year: "numeric" });
}
