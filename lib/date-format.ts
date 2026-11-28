const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Formats the calendar date in the value itself, without converting its timezone. */
export function formatDate(value: string | null | undefined): string {
  if (typeof value !== "string") return "—";
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(value);
  if (!match) return "—";
  const [, year, month, day] = match;
  const y = Number(year); const m = Number(month); const d = Number(day);
  if (m < 1 || m > 12 || d < 1) return "—";
  const leapYear = y % 4 === 0 && (y % 100 !== 0 || y % 400 === 0);
  const daysInMonth = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  if (d > daysInMonth[m - 1]) return "—";
  return `${String(d).padStart(2, "0")} ${MONTHS[m - 1]} ${year}`;
}

/** Displays a backend time as provided; it deliberately does not apply timezone conversion. */
export function formatTime(value: string | null | undefined): string {
  if (typeof value !== "string") return "—";
  const match = /^(?:\d{4}-\d{2}-\d{2}T)?([01]\d|2[0-3]):([0-5]\d)(?::[0-5]\d(?:\.\d+)?)?(?:Z|[+-]\d{2}:\d{2})?$/.exec(value);
  if (!match) return "—";
  return `${match[1]}:${match[2]}`;
}
