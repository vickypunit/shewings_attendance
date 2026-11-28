"use client";

import { greetingFor } from "@/lib/utils";

export function ClockGreeting({ name, timezone, now }: { name: string | null; timezone: string; now: Date | null }) {
  const date = now?.toLocaleDateString("en-IN", { timeZone: timezone, weekday: "long", day: "numeric", month: "long", year: "numeric" });
  const time = now?.toLocaleTimeString("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true }).toUpperCase();

  return (
    <section className="card flex items-center justify-between gap-4 p-5">
      <div className="min-w-0">
        <p className="text-sm text-gray-500">{now ? greetingFor(timezone, now) : "Welcome"}</p>
        <h1 className="mt-0.5 truncate text-xl font-semibold text-gray-900 sm:text-2xl">{name ?? "Welcome"}</h1>
        <p className="mt-1 text-sm text-gray-500" suppressHydrationWarning>
          {date ?? " "}
        </p>
      </div>
      <div className="shrink-0 rounded-xl bg-brand-soft px-3 py-2 text-right">
        <p className="text-lg font-semibold tabular-nums text-brand sm:text-xl" suppressHydrationWarning>
          {time ?? "--:--:--"}
        </p>
      </div>
    </section>
  );
}
