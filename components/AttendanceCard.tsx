import { Clock, LogIn, LogOut, Timer } from "lucide-react";
import type { AttendanceRecord } from "@/lib/normalize";
import { cn, formatTime } from "@/lib/utils";

export function attendanceState(r: AttendanceRecord | null): { label: string; tone: "idle" | "in" | "out" } {
  if (r?.checkOut) return { label: "Checked out", tone: "out" };
  if (r?.checkIn) return { label: "Checked in", tone: "in" };
  return { label: "Not checked in", tone: "idle" };
}

export function AttendanceCard({ record, timezone }: { record: AttendanceRecord | null; timezone: string }) {
  const state = attendanceState(record);
  const tone = {
    idle: "bg-gray-100 text-gray-700",
    in: "bg-green-50 text-green-700",
    out: "bg-brand-soft text-brand",
  }[state.tone];

  return (
    <section className="card p-5" aria-label="Today's attendance">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-semibold text-gray-900">Today&apos;s attendance</h2>
        <span className={cn("rounded-full px-3 py-1 text-xs font-semibold", tone)}>{state.label}</span>
      </div>

      <dl className="mt-4 grid grid-cols-2 gap-3">
        <Stat icon={<LogIn className="h-4 w-4" />} label="Check-in" value={formatTime(record?.checkIn ?? null, timezone)} />
        <Stat icon={<LogOut className="h-4 w-4" />} label="Check-out" value={formatTime(record?.checkOut ?? null, timezone)} />
        {record?.workingHours && <Stat icon={<Timer className="h-4 w-4" />} label="Working hours" value={record.workingHours} />}
        {record?.status && <Stat icon={<Clock className="h-4 w-4" />} label="Status" value={record.status.replace(/_/g, " ")} />}
        {!!record?.lateMinutes && (
          <Stat icon={<Clock className="h-4 w-4" />} label="Late by" value={`${record.lateMinutes} min`} tone="late" />
        )}
        {!!record?.earlyLeaveMinutes && (
          <Stat icon={<Clock className="h-4 w-4" />} label="Early leave" value={`${record.earlyLeaveMinutes} min`} tone="early" />
        )}
      </dl>
    </section>
  );
}

function Stat({ icon, label, value, tone }: { icon: React.ReactNode; label: string; value: string; tone?: "late" | "early" }) {
  const valueTone = tone === "late" ? "text-red-700" : tone === "early" ? "text-amber-800" : "text-gray-900";
  return (
    <div className="rounded-xl border border-gray-100 bg-gray-50 p-3">
      <dt className="flex items-center gap-1.5 text-xs text-gray-500">
        {icon}
        {label}
      </dt>
      <dd className={`mt-1 text-lg font-semibold tabular-nums ${valueTone}`}>{value}</dd>
    </div>
  );
}
