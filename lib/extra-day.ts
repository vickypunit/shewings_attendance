export type ExtraDayPolicy = { weekly_off_days?: unknown[]; holidays?: Array<{ date?: unknown }> };

export function extraDayDateError(value: string, policy: ExtraDayPolicy | null): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return "Select a valid date.";
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.toISOString().slice(0, 10) !== value) return "Select a valid date.";
  const weekday = date.getUTCDay();
  if (weekday === 0 || weekday === 6) return "Extra Day Leave is available only on weekdays.";
  if (!policy) return "Unable to validate this date. Please try again.";
  const dayName = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][weekday];
  const weeklyOff = policy.weekly_off_days ?? [];
  if (weeklyOff.some((off) => off === dayName || off === weekday || off === String(weekday))) {
    return "Extra Day Leave is unavailable on a weekly day off.";
  }
  if ((policy.holidays ?? []).some((holiday) => holiday?.date === value)) return "Extra Day Leave is unavailable on a holiday.";
  return null;
}
