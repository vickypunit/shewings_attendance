import { CalendarX } from "lucide-react";
import { formatMinutes, type AttendanceRecord } from "@/lib/normalize";
import { formatDate, formatTime } from "@/lib/date-format";
import { cn } from "@/lib/utils";

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-600">No status</span>;
  const value = status.toLowerCase();
  const tone = /late|absent/.test(value)
    ? "bg-red-50 text-red-700"
    : /early|leave/.test(value)
      ? "bg-amber-50 text-amber-800"
      : /present|in|full/.test(value)
        ? "bg-green-50 text-green-700"
        : "bg-gray-100 text-gray-700";
  return <span className={cn("rounded-full px-2.5 py-1 text-xs font-semibold capitalize", tone)}>{status.replace(/_/g, " ")}</span>;
}

/** One readable record card layout across phone, tablet, and desktop. */
export function AttendanceHistory({ records, timezone, isIntern = false, variant = "full" }: { records: AttendanceRecord[]; timezone: string; isIntern?: boolean; variant?: "full" | "recent" }) {
  if (records.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
        <CalendarX className="h-8 w-8 text-gray-300" aria-hidden="true" />
        <p className="text-sm font-semibold text-gray-800">No attendance records</p>
        <p className="text-sm text-gray-500">Try another month or date range.</p>
      </div>
    );
  }

  return (
    <ul className="space-y-3" aria-label={variant === "recent" ? "Recent attendance records" : "Attendance records"}>
      {records.map((record, index) => (
        <li key={`${record.date ?? "record"}-${index}`}>
          <AttendanceRecordCard record={record} isIntern={isIntern} timezone={timezone} />
        </li>
      ))}
    </ul>
  );
}

function AttendanceRecordCard({ record, isIntern, timezone }: { record: AttendanceRecord; isIntern: boolean; timezone: string }) {
  const overtime = record.overtimeEligibleMinutes ?? record.extraMinutes;
  const hasEvidence = Boolean(record.evidence?.checkIn || record.evidence?.checkOut);

  return (
    <article className="card overflow-hidden p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-gray-100 pb-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <h3 className="text-sm font-semibold text-gray-900">{formatDate(record.date)}</h3>
          <StatusBadge status={record.status} />
        </div>
        <div className="flex flex-wrap gap-1.5">
          {record.dayPart && <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium capitalize text-gray-700">{record.dayPart.replace(/_/g, " ")}</span>}
          {record.isWeeklyOffWork && <span className="rounded-full bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-800">Weekly off work</span>}
          {!isIntern && record.extraDayCredit && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">Extra day · {record.extraDayCredit.units} ({record.extraDayCredit.status})</span>}
        </div>
      </div>

      <div className="mt-3 grid grid-cols-2 gap-2 sm:gap-3">
        <TimeValue label="Check-in" value={formatTime(record.checkIn)} />
        <TimeValue label="Check-out" value={formatTime(record.checkOut)} />
      </div>

      <dl className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        <Metric label="Working hours" value={record.workingHours ?? "—"} />
        <Metric label="Worked" value={formatMinutes(record.workedMinutes)} />
        <Metric label="Late" value={record.lateMinutes === null ? "—" : `${record.lateMinutes} min`} tone="late" active={!!record.lateMinutes} />
        <Metric label="Early leave" value={record.earlyLeaveMinutes === null ? "—" : `${record.earlyLeaveMinutes} min`} tone="early" active={!!record.earlyLeaveMinutes} />
        <Metric label={`Overtime · ${overtimeLabel(record.overtimeStatus)}`} value={formatMinutes(overtime)} tone="extra" active={!!overtime} />
        <Metric label="Short time" value={formatMinutes(record.shortMinutes)} tone="late" active={!!record.shortMinutes} />
      </dl>

      {hasEvidence && <EvidenceDetails record={record} timezone={timezone} />}
    </article>
  );
}

function TimeValue({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-gray-50 px-3 py-2.5">
    <p className="text-xs font-medium text-gray-500">{label}</p>
    <p className="mt-0.5 text-base font-semibold tabular-nums text-gray-900">{value}</p>
  </div>;
}

function Metric({ label, value, tone, active = false }: { label: string; value: string; tone?: "late" | "early" | "extra"; active?: boolean }) {
  const valueTone = !active ? "text-gray-900" : tone === "late" ? "text-red-700" : tone === "early" ? "text-amber-800" : "text-green-700";
  return <div className="min-w-0 rounded-lg border border-gray-100 px-3 py-2.5">
    <dt className="truncate text-xs font-medium text-gray-500" title={label}>{label}</dt>
    <dd className={cn("mt-1 truncate text-sm font-semibold tabular-nums", valueTone)} title={value}>{value}</dd>
  </div>;
}

function EvidenceDetails({ record, timezone }: { record: AttendanceRecord; timezone: string }) {
  return <details className="mt-3 border-t border-gray-100 pt-3 text-sm">
    <summary className="w-fit cursor-pointer font-semibold text-brand">View attendance evidence</summary>
    <div className="mt-3 grid gap-3 sm:grid-cols-2">
      {([ ["Check-in", record.evidence.checkIn], ["Check-out", record.evidence.checkOut] ] as const).map(([label, evidence]) => evidence && <div className="rounded-lg border border-gray-200 p-3" key={label}>
        <p className="font-semibold text-gray-800">{label}</p>
        {evidence.photoUrl && <img className="mt-2 max-h-56 w-full rounded-lg object-cover" src={`/api/attendance/evidence?url=${encodeURIComponent(evidence.photoUrl)}`} alt={`${label} attendance photo`} loading="lazy" />}
        {evidence.latitude !== null && evidence.longitude !== null && <a className="mt-2 block text-brand underline" href={`https://www.google.com/maps?q=${evidence.latitude},${evidence.longitude}`} target="_blank" rel="noreferrer">View location ({evidence.latitude}, {evidence.longitude})</a>}
        {evidence.accuracy !== null && <p className="mt-1 text-xs text-gray-600">Accuracy: {Math.round(evidence.accuracy)} m</p>}
        {evidence.capturedAt && <p className="mt-1 text-xs text-gray-600">Captured: {new Date(evidence.capturedAt).toLocaleString("en-IN", { timeZone: timezone, dateStyle: "medium", timeStyle: "short" })}</p>}
      </div>)}
    </div>
  </details>;
}

function overtimeLabel(status: string | null) {
  return status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending";
}
