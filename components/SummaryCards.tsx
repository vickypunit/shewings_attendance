"use client";

import { useEffect, useState } from "react";
import type { AttendanceSummary } from "@/lib/normalize";
import { getSummary } from "@/services/attendance-api";

/** Month summary (present / late / early leave / absent / leave ...). */
export function SummaryCards({ month, refreshKey }: { month: string; refreshKey?: unknown }) {
  const [s, setS] = useState<AttendanceSummary | null>(null);

  useEffect(() => {
    let alive = true;
    getSummary(month).then((r) => alive && setS(r.ok ? r.data : null));
    return () => {
      alive = false;
    };
  }, [month, refreshKey]);

  if (!s) return null;
  const items: Array<[string, string | number]> = [
    ["Present", s.present],
    ["Late", s.late],
    ["Early leave", s.earlyLeave],
    ["Absent", s.absent],
    ["Leave", s.leave],
    ["Half day", s.halfDay],
    ["Hours", s.totalWorkingHours],
  ];
  return (
    <section className="card p-5" aria-label="Monthly summary">
      <h2 className="text-base font-semibold text-gray-900">This month</h2>
      <dl className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4 lg:grid-cols-7">
        {items.map(([k, v]) => (
          <div key={k} className="rounded-xl border border-gray-100 bg-gray-50 p-3 text-center">
            <dd className="text-lg font-semibold tabular-nums text-gray-900">{v}</dd>
            <dt className="text-xs text-gray-500">{k}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}
