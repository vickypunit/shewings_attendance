"use client";

import { FlaskConical } from "lucide-react";
import { demoReset } from "@/lib/demo-store";
import { IS_DEMO } from "@/services/attendance-api";

export function DemoBanner() {
  if (!IS_DEMO) return null;
  return (
    <div className="border-b border-amber-200 bg-amber-50">
      <div className="mx-auto flex max-w-5xl items-center justify-between gap-3 px-4 py-2 text-xs text-amber-900">
        <p className="flex items-center gap-1.5">
          <FlaskConical className="h-3.5 w-3.5 shrink-0" />
          <span>
            <strong>Demo mode:</strong> not connected to HRMS yet. Data is saved only in this browser.
          </span>
        </p>
        <button
          onClick={() => {
            if (confirm("Delete all demo attendance data from this browser?")) {
              demoReset();
              location.reload();
            }
          }}
          className="shrink-0 font-semibold underline"
        >
          Reset
        </button>
      </div>
    </div>
  );
}
