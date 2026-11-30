import { CalendarX } from "lucide-react";
import { formatMinutes, type AttendanceRecord } from "@/lib/normalize";
import { formatDate, formatTime } from "@/lib/date-format";
import { cn } from "@/lib/utils";

function StatusBadge({ status }: { status: string | null }) {
  if (!status) return <span className="text-gray-400">—</span>;
  const s = status.toLowerCase();
  const tone = /late|absent/.test(s)
    ? "bg-red-50 text-brand"
    : /early/.test(s)
      ? "bg-amber-50 text-amber-800"
      : /present|in|full/.test(s)
        ? "bg-green-50 text-green-700"
        : /leave/.test(s)
          ? "bg-amber-50 text-amber-800"
          : "bg-gray-100 text-gray-700";
  return <span className={cn("inline-block rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize", tone)}>{status.replace(/_/g, " ")}</span>;
}

/** Presentational list: table on md+, cards on phones. */
export function AttendanceHistory({ records, timezone, isIntern = false }: { records: AttendanceRecord[]; timezone: string; isIntern?: boolean }) {
  if (records.length === 0) {
    return (
      <div className="card flex flex-col items-center gap-2 px-6 py-10 text-center">
        <CalendarX className="h-8 w-8 text-gray-300" />
        <p className="text-sm font-medium text-gray-700">No attendance records</p>
        <p className="text-xs text-gray-500">Records will appear here once attendance is marked.</p>
      </div>
    );
  }

  return (
    <>
      {/* Mobile cards */}
      <ul className="space-y-3 md:hidden">
        {records.map((r, i) => (
          <li key={(r.date ?? "") + i} className="card p-4">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-gray-900">{formatDate(r.date)}</p>
              <StatusBadge status={r.status} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
              <Cell label="In" value={formatTime(r.checkIn)} />
              <Cell label="Out" value={formatTime(r.checkOut)} />
              <MetricCell label="Late" value={r.lateMinutes === null ? "—" : `${r.lateMinutes} min`} tone="late" active={!!r.lateMinutes} />
              <MetricCell label="Early leave" value={r.earlyLeaveMinutes === null ? "—" : `${r.earlyLeaveMinutes} min`} tone="early" active={!!r.earlyLeaveMinutes} />
              <Cell label="Hours" value={r.workingHours ?? "—"} />
              <Cell label="Worked" value={formatMinutes(r.workedMinutes)} />
              <MetricCell label={`Overtime · ${overtimeLabel(r.overtimeStatus)}`} value={formatMinutes(r.overtimeEligibleMinutes ?? r.extraMinutes)} tone="extra" active={!!(r.overtimeEligibleMinutes ?? r.extraMinutes)} />
              <MetricCell label="Short" value={formatMinutes(r.shortMinutes)} tone="late" active={!!r.shortMinutes} />
            </div>
            {r.isWeeklyOffWork && <p className="mt-3 inline-flex rounded-full bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-800">Weekly off work</p>}
            {!isIntern && r.extraDayCredit && <p className="mt-2 inline-flex rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold capitalize text-blue-800">Extra Day earned ({r.extraDayCredit.status})</p>}
          </li>
        ))}
      </ul>

      {/* Desktop table */}
      <div className="card hidden overflow-hidden md:block">
        <table className="w-full text-sm">
          <thead className="bg-gray-50 text-left text-xs uppercase tracking-wide text-gray-500">
            <tr>
              <th className="px-5 py-3 font-medium">Date</th>
              <th className="px-5 py-3 font-medium">Check-in</th>
              <th className="px-5 py-3 font-medium">Check-out</th>
              <th className="px-5 py-3 font-medium">Status</th>
              <th className="px-5 py-3 font-medium">Late</th>
              <th className="px-5 py-3 font-medium">Early leave</th>
              <th className="px-5 py-3 font-medium">Hours</th>
              <th className="px-5 py-3 font-medium">Worked</th>
              <th className="px-5 py-3 font-medium">Overtime status</th>
              <th className="px-5 py-3 font-medium">Short</th>
              <th className="px-5 py-3 font-medium">Off day</th>
              {!isIntern && <th className="px-5 py-3 font-medium">Extra Day</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {records.map((r, i) => (
              <tr key={(r.date ?? "") + i} className="hover:bg-gray-50">
                <td className="px-5 py-3.5 font-medium text-gray-900">{formatDate(r.date)}</td>
                <td className="px-5 py-3.5 tabular-nums text-gray-700">{formatTime(r.checkIn)}</td>
                <td className="px-5 py-3.5 tabular-nums text-gray-700">{formatTime(r.checkOut)}</td>
                <td className="px-5 py-3.5">
                  <StatusBadge status={r.status} />
                </td>
                <td className="px-5 py-3.5">
                  <MetricBadge value={r.lateMinutes === null ? "—" : `${r.lateMinutes} min`} tone="late" active={!!r.lateMinutes} />
                </td>
                <td className="px-5 py-3.5">
                  <MetricBadge value={r.earlyLeaveMinutes === null ? "—" : `${r.earlyLeaveMinutes} min`} tone="early" active={!!r.earlyLeaveMinutes} />
                </td>
                <td className="px-5 py-3.5 tabular-nums text-gray-700">{r.workingHours ?? "—"}</td>
                <td className="px-5 py-3.5 tabular-nums text-gray-700">{formatMinutes(r.workedMinutes)}</td>
                <td className="px-5 py-3.5"><MetricBadge value={`${formatMinutes(r.overtimeEligibleMinutes ?? r.extraMinutes)} · ${overtimeLabel(r.overtimeStatus)}`} tone="extra" active={!!(r.overtimeEligibleMinutes ?? r.extraMinutes)} /></td>
                <td className="px-5 py-3.5"><MetricBadge value={formatMinutes(r.shortMinutes)} tone="late" active={!!r.shortMinutes} /></td>
                <td className="px-5 py-3.5">{r.isWeeklyOffWork ? <span className="rounded-full bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-800">Weekly off work</span> : "—"}</td>
                {!isIntern && <td className="px-5 py-3.5">{r.extraDayCredit ? <span className="rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold capitalize text-blue-800">{r.extraDayCredit.units} ({r.extraDayCredit.status})</span> : "—"}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function overtimeLabel(status: string | null) {
  return status === "approved" ? "Approved" : status === "rejected" ? "Rejected" : "Pending approval";
}

function MetricCell({ label, value, tone, active }: { label: string; value: string; tone: "late" | "early" | "extra"; active: boolean }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <MetricBadge value={value} tone={tone} active={active} />
    </div>
  );
}

function MetricBadge({ value, tone, active }: { value: string; tone: "late" | "early" | "extra"; active: boolean }) {
  const colors = tone === "late" ? "bg-red-50 text-red-700" : tone === "extra" ? "bg-green-50 text-green-700" : "bg-amber-50 text-amber-800";
  return (
    <span className={cn("mt-1 inline-block rounded-full px-2 py-0.5 text-xs font-semibold tabular-nums", active ? colors : "text-gray-500")}>
      {value}
    </span>
  );
}

function Cell({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <p className="text-xs text-gray-500">{label}</p>
      <p className="font-medium tabular-nums text-gray-800">{value}</p>
    </div>
  );
}
