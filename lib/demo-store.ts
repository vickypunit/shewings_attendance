"use client";

import type { AttendanceRecord } from "./normalize";
import { TIMEZONE } from "./app-config";
import { todayIn } from "./utils";

/**
 * DEMO DATA STORE (temporary). Records live only in THIS browser (localStorage).
 * They are NOT sent to the WorkTrack-HRMS backend. It follows the same rules the real
 * attendance API is expected to follow (one check-in per day, check-out only after check-in).
 */
const KEY = "shewings_demo_attendance_v1";

function read(): AttendanceRecord[] {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function write(records: AttendanceRecord[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(records));
  } catch {
    /* storage unavailable (private mode) */
  }
}

function nowTime(): string {
  const p = new Intl.DateTimeFormat("en-GB", { timeZone: TIMEZONE, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: false }).formatToParts(new Date());
  const g = (t: string) => (p.find((x) => x.type === t)?.value ?? "00").replace("24", "00");
  return `${g("hour")}:${g("minute")}:${g("second")}`;
}

function secs(t: string) {
  const [h, m, s] = t.split(":").map(Number);
  return h * 3600 + m * 60 + (s || 0);
}

function hoursText(a: string, b: string) {
  const d = Math.max(0, secs(b) - secs(a));
  return `${Math.floor(d / 3600)}h ${String(Math.floor((d % 3600) / 60)).padStart(2, "0")}m`;
}

export function demoList(): AttendanceRecord[] {
  return read().sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export function demoCheckIn(): { ok: true; message: string } | { ok: false; message: string } {
  const today = todayIn(TIMEZONE);
  const all = read();
  if (all.some((r) => r.date === today && r.checkIn)) return { ok: false, message: "You have already checked in today." };
  all.push({ date: today, checkIn: nowTime(), checkOut: null, status: "present", workingHours: null, lateMinutes: null, earlyLeaveMinutes: null, shift: null, workedMinutes: null, extraMinutes: null, overtimeStatus: null, overtimeEligibleMinutes: null, shortMinutes: null, dayPart: null, isWeeklyOffWork: false, extraDayCredit: null, evidence: { checkIn: null, checkOut: null } });
  write(all);
  return { ok: true, message: "Checked in successfully." };
}

export function demoCheckOut(): { ok: true; message: string } | { ok: false; message: string } {
  const today = todayIn(TIMEZONE);
  const all = read();
  const rec = all.find((r) => r.date === today);
  if (!rec?.checkIn) return { ok: false, message: "You have not checked in today." };
  if (rec.checkOut) return { ok: false, message: "You have already checked out today." };
  rec.checkOut = nowTime();
  rec.workingHours = hoursText(rec.checkIn, rec.checkOut);
  write(all);
  return { ok: true, message: "Checked out successfully." };
}

export function demoReset() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}
