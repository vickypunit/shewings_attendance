"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDate } from "@/lib/date-format";
import { formatMinutes } from "@/lib/normalize";

type Credit = { id: number; work_date?: string | null; worked_minutes?: number | null; units?: number | string | null; status?: string; expires_at?: string | null; employee?: { id?: number; name?: string; employee_code?: string; department?: string | null } | null };
type PageData = { data?: Credit[]; current_page?: number; last_page?: number; total?: number };

export default function ExtraDayApprovalsPage() {
  const [status, setStatus] = useState("pending");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<PageData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [active, setActive] = useState<number | null>(null);
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [remarks, setRemarks] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const response = await fetch(`/api/admin/extra-day-credits?status=${encodeURIComponent(status)}&page=${page}`, { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (response.status === 401) { window.location.assign("/login?expired=1"); return; }
      if (!response.ok) { setData(null); setError(response.status === 403 ? "You do not have permission to review Extra Day credits." : body?.message || "Unable to load Extra Day credits."); }
      else setData(body?.data ?? null);
    } catch { setError("Could not connect to the service. Please try again."); }
    setLoading(false);
  }, [status, page]);

  useEffect(() => { void load(); }, [load]);

  async function review(id: number, action: "approve" | "reject", note?: string) {
    if (active !== null) return;
    if (action === "approve" && !window.confirm("Approve this Extra Day credit?")) return;
    setActive(id); setError("");
    try {
      const response = await fetch(`/api/admin/extra-day-credits/${id}/${action}`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(note ? { remarks: note } : {}),
      });
      const body = await response.json().catch(() => null);
      if (response.status === 401) { window.location.assign("/login?expired=1"); return; }
      if (!response.ok) setError(response.status === 403 ? "You do not have permission to review this credit." : body?.message || "The review could not be completed.");
      else { setRejectId(null); setRemarks(""); await load(); }
    } catch { setError("Could not connect to the service. Please try again."); }
    finally { setActive(null); }
  }

  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold">Extra Day Approvals</h1><p className="mt-1 text-sm text-gray-500">Review read-only attendance credits earned on holidays or weekly days off.</p></div>
      <label className="text-sm font-medium">Status<select className="input mt-1 w-auto" value={status} onChange={(event) => { setStatus(event.target.value); setPage(1); }}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="expired">Expired</option></select></label>
    </div>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{error}<button className="ml-3 underline" onClick={() => void load()}>Retry</button></div>}
    {loading ? <div className="card p-8 text-center text-sm text-gray-500" aria-busy="true">Loading Extra Day credits…</div> : !data?.data?.length ? <div className="card p-8 text-center text-sm text-gray-500">No Extra Day credits found for this status.</div> : <>
      <div className="space-y-3 lg:hidden">{data.data.map((credit) => <article className="card space-y-3 p-4" key={credit.id}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{credit.employee?.name || "Unknown"}</p><p className="mt-0.5 text-xs text-gray-500">{credit.employee?.employee_code || "—"}</p><p className="mt-1 truncate text-xs text-gray-500">{credit.employee?.department || "No department"}</p></div><span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold capitalize text-amber-900">{credit.status || "Unknown"}</span></div><div className="grid grid-cols-2 gap-2"><div className="rounded-lg bg-gray-50 px-3 py-2"><p className="text-[11px] text-gray-500">Work date</p><p className="mt-0.5 text-sm font-semibold">{formatDate(credit.work_date)}</p></div><div className="rounded-lg bg-gray-50 px-3 py-2"><p className="text-[11px] text-gray-500">Worked</p><p className="mt-0.5 text-sm font-semibold">{formatMinutes(credit.worked_minutes)}</p></div><div className="rounded-lg bg-gray-50 px-3 py-2"><p className="text-[11px] text-gray-500">Units</p><p className="mt-0.5 text-sm font-semibold">{credit.units == null ? "—" : Number(credit.units)}</p></div><div className="rounded-lg bg-gray-50 px-3 py-2"><p className="text-[11px] text-gray-500">Expires</p><p className="mt-0.5 text-sm font-semibold">{formatDate(credit.expires_at)}</p></div></div>{credit.status === "pending" && <div className="grid grid-cols-2 gap-2"><button disabled={active !== null} className="rounded-lg bg-green-700 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50" onClick={() => void review(credit.id, "approve")}>{active === credit.id ? "Saving…" : "Approve"}</button><button disabled={active !== null} className="rounded-lg border border-red-300 px-3 py-2.5 text-sm font-semibold text-red-800 disabled:opacity-50" onClick={() => { setRejectId(credit.id); setRemarks(""); }}>Reject</button></div>}</article>)}</div>
      <div className="card hidden overflow-x-auto lg:block"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr>{["Employee", "Department", "Work date", "Worked", "Units", "Status", "Expires", "Actions"].map((label) => <th className="px-3 py-3" key={label}>{label}</th>)}</tr></thead>
        <tbody>{data.data.map((credit) => <tr className="border-t" key={credit.id}><td className="px-3 py-3 font-medium">{credit.employee?.name || "Unknown"}<span className="block text-xs font-normal text-gray-500">{credit.employee?.employee_code || "—"}</span></td><td className="px-3 py-3">{credit.employee?.department || "—"}</td><td className="px-3 py-3">{formatDate(credit.work_date)}</td><td className="px-3 py-3">{formatMinutes(credit.worked_minutes)}</td><td className="px-3 py-3">{credit.units == null ? "—" : Number(credit.units)}</td><td className="px-3 py-3"><span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-semibold capitalize text-amber-900">{credit.status || "Unknown"}</span></td><td className="px-3 py-3">{formatDate(credit.expires_at)}</td><td className="px-3 py-3">{credit.status === "pending" && <div className="flex gap-2"><button disabled={active !== null} className="rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" onClick={() => void review(credit.id, "approve")}>{active === credit.id ? "Saving…" : "Approve"}</button><button disabled={active !== null} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-800 disabled:opacity-50" onClick={() => { setRejectId(credit.id); setRemarks(""); }}>Reject</button></div>}</td></tr>)}</tbody>
      </table></div>
      {rejectId !== null && <form className="card space-y-3 p-4" onSubmit={(event) => { event.preventDefault(); void review(rejectId, "reject", remarks); }}><h2 className="font-semibold">Reject Extra Day credit</h2><label className="block text-sm">Remarks (required by the server)<textarea className="input mt-1 min-h-20" required maxLength={2000} value={remarks} onChange={(event) => setRemarks(event.target.value)} /></label><div className="flex gap-2"><button className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={active !== null || !remarks.trim()}>{active === rejectId ? "Saving…" : "Confirm rejection"}</button><button type="button" className="rounded-lg border px-4 py-2 text-sm" disabled={active !== null} onClick={() => setRejectId(null)}>Cancel</button></div></form>}
      <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600"><span>{data.total ?? 0} credits · Page {data.current_page ?? page} of {data.last_page ?? 1}</span><div className="flex gap-2"><button className="rounded-lg border px-3 py-2 disabled:opacity-50" disabled={page <= 1} onClick={() => setPage((value) => value - 1)}>Previous</button><button className="rounded-lg border px-3 py-2 disabled:opacity-50" disabled={page >= (data.last_page ?? 1)} onClick={() => setPage((value) => value + 1)}>Next</button></div></div>
    </>}
  </div>;
}
