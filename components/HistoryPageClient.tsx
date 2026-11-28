"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { useState } from "react";
import { TIMEZONE } from "@/lib/app-config";
import { AttendanceHistory } from "./AttendanceHistory";
import { HistorySkeleton } from "./LoadingSkeleton";
import { useMyAttendance } from "./useMyAttendance";

export function HistoryPageClient({ employeeType }: { employeeType: string | null }) {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const { data, error, loading, reload } = useMyAttendance(month);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-3">
        <h1 className="text-xl font-semibold text-gray-900">Attendance history</h1>
        <label className="sr-only" htmlFor="month">Attendance month</label>
        <input id="month" type="month" value={month} onChange={(e) => setMonth(e.target.value)} disabled={loading || !!error} className="input w-auto py-2.5 text-sm" />
      </div>

      {loading ? (
        <HistorySkeleton />
      ) : error ? (
        <div className="card flex flex-col items-center gap-3 p-6 text-center" role="alert">
          <AlertCircle className="h-8 w-8 text-brand" />
          <p className="text-sm text-gray-700">{error}</p>
          <button onClick={() => reload()} className="btn-primary">
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        </div>
      ) : (
        <AttendanceHistory records={data?.records ?? []} timezone={data?.timezone ?? TIMEZONE} isIntern={/intern/i.test(employeeType ?? "")} />
      )}
    </div>
  );
}
