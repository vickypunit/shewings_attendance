"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDate } from "@/lib/date-format";
import { formatMinutes } from "@/lib/normalize";

type UsageRequest = {
  id: number;
  minutes: number;
  reason?: string;
  status?: string;
  review_note?: string | null;
  created_at?: string | null;
};
type Credit = {
  id: number;
  minutes: number;
  source?: string;
  description?: string | null;
  created_at?: string | null;
};
type Page<T> = { data?: T[]; current_page?: number; last_page?: number; total?: number };
type OvertimeData = { available_minutes?: number; requests?: Page<UsageRequest>; credits?: Page<Credit> };

export function OvertimePageClient() {
  const [data, setData] = useState<OvertimeData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [hours, setHours] = useState("");
  const [reason, setReason] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/overtime", { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (response.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setData(null);
        setError(response.status === 403 ? "Extra-hours self-service is only available to employee accounts." : body?.message || "Unable to load your extra-hours balance.");
      } else {
        setData(body?.data ?? null);
      }
    } catch {
      setError("Could not connect to the service. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { void load(); }, [load]);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/overtime", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ hours: Number(hours), reason }),
      });
      const body = await response.json().catch(() => null);
      if (response.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError(body?.message || "The extra-hours request could not be submitted.");
        return;
      }
      setHours("");
      setReason("");
      await load();
    } catch {
      setError("Could not connect to the service. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  const availableMinutes = data?.available_minutes ?? 0;
  return <div className="space-y-5">
    <div>
      <h1 className="text-2xl font-semibold">Extra hours</h1>
      <p className="mt-1 text-sm text-gray-500">Extra time is added automatically after attendance is checked out. Approved use requests are deducted from your balance.</p>
    </div>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{error}<button className="ml-3 underline" onClick={() => void load()}>Retry</button></div>}
    {loading ? <div className="card p-8 text-center text-sm text-gray-500" aria-busy="true">Loading extra-hours balance…</div> : data && <>
      <section className="card p-5">
        <p className="text-sm font-medium text-gray-500">Available balance</p>
        <p className="mt-1 text-3xl font-semibold tabular-nums text-gray-900">{formatMinutes(availableMinutes)}</p>
      </section>
      <form className="card space-y-3 p-5" onSubmit={(event) => void submit(event)}>
        <h2 className="font-semibold">Request extra hours for use</h2>
        <p className="text-sm text-gray-500">Your manager must approve the request before the hours are deducted.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-sm">Hours<input className="input mt-1" type="number" min="0.02" max="1000" step="0.01" required value={hours} onChange={(event) => setHours(event.target.value)} /></label>
          <label className="text-sm">Reason<input className="input mt-1" maxLength={1000} required value={reason} onChange={(event) => setReason(event.target.value)} /></label>
        </div>
        <button className="btn-primary disabled:opacity-50" disabled={saving || availableMinutes < 1}>{saving ? "Submitting…" : "Submit request"}</button>
      </form>
      <section className="space-y-3">
        <h2 className="font-semibold">Your use requests</h2>
        {!data.requests?.data?.length ? <div className="card p-6 text-center text-sm text-gray-500">No extra-hours requests yet.</div> : <div className="card divide-y divide-gray-100">
          {data.requests.data.map((item) => <div className="flex flex-wrap items-start justify-between gap-3 p-4" key={item.id}>
            <div><p className="font-medium">{formatMinutes(item.minutes)} · {item.reason || "No reason provided"}</p><p className="mt-1 text-xs text-gray-500">Requested {formatDate(item.created_at)}</p>{item.review_note && <p className="mt-1 text-sm text-gray-600">Review note: {item.review_note}</p>}</div>
            <StatusBadge status={item.status} />
          </div>)}
        </div>}
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">Credit history</h2>
        {!data.credits?.data?.length ? <div className="card p-6 text-center text-sm text-gray-500">No extra-hours credits yet.</div> : <div className="card divide-y divide-gray-100">
          {data.credits.data.map((item) => <div className="flex flex-wrap items-start justify-between gap-3 p-4" key={item.id}>
            <div><p className="font-medium">{item.source === "attendance" ? "Attendance overtime" : "Manual adjustment"}</p><p className="mt-1 text-xs text-gray-500">{formatDate(item.created_at)} · {item.description || "—"}</p></div>
            <span className="font-semibold tabular-nums text-green-700">+{formatMinutes(item.minutes)}</span>
          </div>)}
        </div>}
      </section>
    </>}
  </div>;
}

function StatusBadge({ status }: { status?: string }) {
  const value = status || "unknown";
  const tone = value === "approved" ? "bg-green-100 text-green-800" : value === "rejected" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>{value}</span>;
}
