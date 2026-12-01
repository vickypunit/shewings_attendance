"use client";

import { AlertCircle, Download, RefreshCw } from "lucide-react";
import { useEffect, useState } from "react";
import { TIMEZONE } from "@/lib/app-config";
import type { AttendanceRecord } from "@/lib/normalize";
import { formatMinutes } from "@/lib/normalize";
import { formatDate, formatTime } from "@/lib/date-format";
import { downloadCsv } from "@/lib/csv-download";
import { getMyAttendance } from "@/services/attendance-api";
import { AttendanceHistory } from "./AttendanceHistory";
import { HistorySkeleton } from "./LoadingSkeleton";

const todayIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: TIMEZONE, year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const currentMonth = () => todayIndia().slice(0, 7);

function monthsBetween(from: string, to: string): string[] {
  const [fromYear, fromMonth] = from.slice(0, 7).split("-").map(Number);
  const [toYear, toMonth] = to.slice(0, 7).split("-").map(Number);
  const months: string[] = [];
  for (let year = fromYear, month = fromMonth; year < toYear || (year === toYear && month <= toMonth);) {
    months.push(`${year}-${String(month).padStart(2, "0")}`);
    month += 1;
    if (month === 13) { month = 1; year += 1; }
  }
  return months;
}

export function HistoryPageClient({ employeeType }: { employeeType: string | null }) {
  const [mode, setMode] = useState<"month" | "range">("month");
  const [month, setMonth] = useState(currentMonth);
  const [from, setFrom] = useState(() => `${currentMonth()}-01`);
  const [to, setTo] = useState(todayIndia);
  const [records, setRecords] = useState<AttendanceRecord[]>([]);
  const [timezone, setTimezone] = useState(TIMEZONE);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshVersion, setRefreshVersion] = useState(0);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true); setError(null);
      if (mode === "range" && (!from || !to || from > to)) {
        setRecords([]); setError("Choose a valid start and end date."); setLoading(false); return;
      }
      try {
        const selectedMonths = mode === "month" ? [month] : monthsBetween(from, to);
        const responses = await Promise.all(selectedMonths.map((selectedMonth) => getMyAttendance(selectedMonth)));
        const failed = responses.find((response) => !response.ok);
        if (failed && !failed.ok) throw new Error(failed.error.message);
        const successful = responses.filter((response) => response.ok);
        const combined = successful.flatMap((response) => response.data.records);
        const visible = mode === "range" ? combined.filter((record) => record.date && record.date >= from && record.date <= to) : combined;
        if (active) {
          setRecords(visible);
          setTimezone(successful[0]?.data.timezone ?? TIMEZONE);
        }
      } catch (cause) {
        if (active) { setRecords([]); setError(cause instanceof Error ? cause.message : "Could not load attendance."); }
      } finally { if (active) setLoading(false); }
    }
    void load();
    return () => { active = false; };
  }, [mode, month, from, to, refreshVersion]);

  function downloadSheet() {
    const headers = ["Date", "Status", "Check-in", "Check-out", "Working hours", "Worked", "Late minutes", "Early leave minutes", "Overtime minutes", "Overtime status", "Short minutes", "Day part", "Weekly off work", "Extra day units", "Extra day status", "Check-in latitude", "Check-in longitude", "Check-in accuracy m", "Check-in captured at", "Check-out latitude", "Check-out longitude", "Check-out accuracy m", "Check-out captured at"];
    const rows = records.map((record) => [record.date, record.status, formatTime(record.checkIn), formatTime(record.checkOut), record.workingHours, formatMinutes(record.workedMinutes), record.lateMinutes, record.earlyLeaveMinutes, formatMinutes(record.overtimeEligibleMinutes ?? record.extraMinutes), record.overtimeStatus, formatMinutes(record.shortMinutes), record.dayPart, record.isWeeklyOffWork ? "Yes" : "No", record.extraDayCredit?.units, record.extraDayCredit?.status, record.evidence.checkIn?.latitude, record.evidence.checkIn?.longitude, record.evidence.checkIn?.accuracy, record.evidence.checkIn?.capturedAt, record.evidence.checkOut?.latitude, record.evidence.checkOut?.longitude, record.evidence.checkOut?.accuracy, record.evidence.checkOut?.capturedAt]);
    const period = mode === "month" ? month : `${from}_to_${to}`;
    downloadCsv(`my_attendance_${period}.csv`, headers, rows);
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">Attendance history</h1>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs text-gray-500">Show
            <select className="input mt-1 py-2.5 text-sm" value={mode} onChange={(event) => setMode(event.target.value as "month" | "range")}>
              <option value="month">Month</option><option value="range">Date range</option>
            </select>
          </label>
          {mode === "month" ? <label className="text-xs text-gray-500">Month<input type="month" value={month} onChange={(event) => setMonth(event.target.value)} className="input mt-1 py-2.5 text-sm" /></label> : <>
            <label className="text-xs text-gray-500">From<input type="date" value={from} max={to || undefined} onChange={(event) => setFrom(event.target.value)} className="input mt-1 py-2.5 text-sm" /></label>
            <label className="text-xs text-gray-500">To<input type="date" value={to} min={from || undefined} max={todayIndia()} onChange={(event) => setTo(event.target.value)} className="input mt-1 py-2.5 text-sm" /></label>
          </>}
          <button type="button" onClick={downloadSheet} disabled={loading || !!error} className="inline-flex items-center gap-2 rounded-xl border border-gray-300 bg-white px-4 py-2.5 text-sm font-semibold text-gray-800 disabled:opacity-50"><Download className="h-4 w-4" /> Download CSV</button>
        </div>
      </div>

      {loading ? <HistorySkeleton /> : error ? (
        <div className="card flex flex-col items-center gap-3 p-6 text-center" role="alert">
          <AlertCircle className="h-8 w-8 text-brand" />
          <p className="text-sm text-gray-700">{error}</p>
          <button onClick={() => setRefreshVersion((value) => value + 1)} className="btn-primary"><RefreshCw className="h-4 w-4" /> Try again</button>
        </div>
      ) : <AttendanceHistory records={records} timezone={timezone} isIntern={/intern/i.test(employeeType ?? "")} />}
      {!loading && !error && mode === "range" && records.length > 0 && <p className="text-xs text-gray-500">Showing {formatDate(from)} to {formatDate(to)} · {records.length} record(s)</p>}
    </div>
  );
}
