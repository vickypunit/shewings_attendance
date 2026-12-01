"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDate } from "@/lib/date-format";
import { formatMinutes } from "@/lib/normalize";

type Employee = { id: number; name: string; employee_code?: string | null };
type UsageRequest = { id: number; minutes: number; reason?: string; status?: string; review_note?: string | null; created_at?: string | null; employee?: Employee | null; reviewer?: { name?: string } | null };
type Credit = { id: number; minutes: number; source?: string; description?: string | null; created_at?: string | null; employee?: Employee | null; added_by?: { name?: string } | null };
type Page<T> = { data?: T[]; current_page?: number; last_page?: number; total?: number };
type Payload = { data?: { employees?: Employee[]; requests?: Page<UsageRequest>; credits?: Page<Credit>; status?: string }; message?: string };

export function AdminOvertimeClient() {
  const [status, setStatus] = useState("pending");
  const [requestPage, setRequestPage] = useState(1);
  const [creditPage, setCreditPage] = useState(1);
  const [payload, setPayload] = useState<Payload | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [active, setActive] = useState<number | null>(null);
  const [error, setError] = useState("");
  const [employeeId, setEmployeeId] = useState("");
  const [hours, setHours] = useState("");
  const [description, setDescription] = useState("");
  const [rejectId, setRejectId] = useState<number | null>(null);
  const [reviewNote, setReviewNote] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const params = new URLSearchParams({ status, requests_page: String(requestPage), credits_page: String(creditPage) });
      const response = await fetch(`/api/admin/overtime?${params}`, { cache: "no-store" });
      const body = await response.json().catch(() => null);
      if (response.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setPayload(null);
        setError(response.status === 403 ? "You do not have permission to manage extra hours." : body?.message || "Unable to load extra-hours data.");
      } else {
        setPayload(body);
      }
    } catch {
      setError("Could not connect to the service. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [status, requestPage, creditPage]);

  useEffect(() => { void load(); }, [load]);

  async function addCredit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/admin/overtime/credits", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ employee_id: employeeId, hours: Number(hours), description }),
      });
      const body = await response.json().catch(() => null);
      if (response.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError(response.status === 403 ? "You do not have permission to add extra hours." : body?.message || "The credit could not be added.");
        return;
      }
      setEmployeeId("");
      setHours("");
      setDescription("");
      setCreditPage(1);
      await load();
    } catch {
      setError("Could not connect to the service. Please try again.");
    } finally {
      setSaving(false);
    }
  }

  async function review(id: number, action: "approve" | "reject", note?: string) {
    if (active !== null) return;
    if (action === "approve" && !window.confirm("Approve this extra-hours use request?")) return;
    setActive(id);
    setError("");
    try {
      const response = await fetch(`/api/admin/overtime/requests/${id}/${action}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(note ? { review_note: note } : {}),
      });
      const body = await response.json().catch(() => null);
      if (response.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      if (!response.ok) {
        setError(response.status === 403 ? "You do not have permission to review this request." : body?.message || "The review could not be completed.");
      } else {
        setRejectId(null);
        setReviewNote("");
        await load();
      }
    } catch {
      setError("Could not connect to the service. Please try again.");
    } finally {
      setActive(null);
    }
  }

  const data = payload?.data;
  const requests = data?.requests;
  const credits = data?.credits;
  return <div className="space-y-5">
    <div className="flex flex-wrap items-end justify-between gap-3"><div><h1 className="text-2xl font-semibold">Extra hours</h1><p className="mt-1 text-sm text-gray-500">Attendance overtime is credited automatically. Add manual adjustments or review employee use requests.</p></div>
      <label className="text-sm font-medium">Request status<select className="input mt-1 w-auto" value={status} onChange={(event) => { setStatus(event.target.value); setRequestPage(1); }}><option value="pending">Pending</option><option value="approved">Approved</option><option value="rejected">Rejected</option><option value="all">All</option></select></label>
    </div>
    {error && <div className="rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800" role="alert">{error}<button className="ml-3 underline" onClick={() => void load()}>Retry</button></div>}
    <form className="card space-y-3 p-4" onSubmit={(event) => void addCredit(event)}>
      <h2 className="font-semibold">Add manual credit</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <label className="text-sm">Employee<select className="input mt-1" required value={employeeId} onChange={(event) => setEmployeeId(event.target.value)}><option value="">Select employee</option>{(data?.employees ?? []).map((employee) => <option value={employee.id} key={employee.id}>{employee.name} · {employee.employee_code || employee.id}</option>)}</select></label>
        <label className="text-sm">Hours<input className="input mt-1" type="number" min="0.02" max="1000" step="0.01" required value={hours} onChange={(event) => setHours(event.target.value)} /></label>
        <label className="text-sm sm:col-span-2">Reason / details<input className="input mt-1" maxLength={1000} required value={description} onChange={(event) => setDescription(event.target.value)} /></label>
      </div>
      <button className="btn-primary disabled:opacity-50" disabled={saving}>{saving ? "Saving…" : "Add hours"}</button>
    </form>
    {loading ? <div className="card p-8 text-center text-sm text-gray-500" aria-busy="true">Loading extra-hours data…</div> : <>
      <section className="space-y-3">
        <h2 className="font-semibold">Extra-hours use requests</h2>
        {!requests?.data?.length ? <div className="card p-6 text-center text-sm text-gray-500">No requests for this status.</div> : <>
          <div className="space-y-3 lg:hidden">{requests.data.map((item) => <article className="card space-y-3 p-4" key={item.id}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.employee?.name || "Employee unavailable"}</p><p className="mt-0.5 text-xs text-gray-500">{item.employee?.employee_code || "—"} · {formatDate(item.created_at)}</p></div><StatusBadge status={item.status} /></div><MobileValue label="Hours requested" value={formatMinutes(item.minutes)} /><p className="break-words text-sm text-gray-700">{item.reason || "—"}</p>{item.review_note && <p className="text-xs text-gray-500">Note: {item.review_note}</p>}{item.status === "pending" ? <div className="grid grid-cols-2 gap-2"><button disabled={active !== null} className="rounded-lg bg-green-700 px-3 py-2.5 text-sm font-semibold text-white disabled:opacity-50" onClick={() => void review(item.id, "approve")}>{active === item.id ? "Saving…" : "Approve"}</button><button disabled={active !== null} className="rounded-lg border border-red-300 px-3 py-2.5 text-sm font-semibold text-red-800 disabled:opacity-50" onClick={() => { setRejectId(item.id); setReviewNote(""); }}>Reject</button></div> : <p className="text-xs text-gray-500">Decision by {item.reviewer?.name || "—"}</p>}</article>)}</div>
          <div className="card hidden overflow-x-auto lg:block"><table className="w-full min-w-[850px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr>{["Employee", "Requested", "Hours", "Reason", "Status", "Decision"].map((item) => <th className="px-3 py-3" key={item}>{item}</th>)}</tr></thead><tbody>
          {requests.data.map((item) => <tr className="border-t" key={item.id}><td className="px-3 py-3 font-medium">{item.employee?.name || "Employee unavailable"}<span className="block text-xs font-normal text-gray-500">{item.employee?.employee_code || "—"}</span></td><td className="px-3 py-3">{formatDate(item.created_at)}</td><td className="px-3 py-3">{formatMinutes(item.minutes)}</td><td className="px-3 py-3">{item.reason || "—"}{item.review_note && <span className="mt-1 block text-xs text-gray-500">Note: {item.review_note}</span>}</td><td className="px-3 py-3"><StatusBadge status={item.status} /></td><td className="px-3 py-3">{item.status === "pending" ? <div className="flex gap-2"><button disabled={active !== null} className="rounded-lg bg-green-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" onClick={() => void review(item.id, "approve")}>{active === item.id ? "Saving…" : "Approve"}</button><button disabled={active !== null} className="rounded-lg border border-red-300 px-3 py-2 text-xs font-semibold text-red-800 disabled:opacity-50" onClick={() => { setRejectId(item.id); setReviewNote(""); }}>Reject</button></div> : item.reviewer?.name || "—"}</td></tr>)}
        </tbody></table></div>
        </>}
        <Pagination label={`${requests?.total ?? 0} requests`} page={requests?.current_page ?? requestPage} lastPage={requests?.last_page ?? 1} previous={() => setRequestPage((value) => Math.max(1, value - 1))} next={() => setRequestPage((value) => value + 1)} />
      </section>
      <section className="space-y-3">
        <h2 className="font-semibold">Credit history</h2>
        {!credits?.data?.length ? <div className="card p-6 text-center text-sm text-gray-500">No extra-hours credits yet.</div> : <>
          <div className="space-y-3 lg:hidden">{credits.data.map((item) => <article className="card space-y-3 p-4" key={item.id}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="truncate text-sm font-semibold">{item.employee?.name || "Employee unavailable"}</p><p className="mt-0.5 text-xs text-gray-500">{item.employee?.employee_code || "—"} · {formatDate(item.created_at)}</p></div><span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold capitalize">{item.source === "attendance" ? "Attendance" : "Manual"}</span></div><MobileValue label="Hours" value={formatMinutes(item.minutes)} /><p className="break-words text-sm text-gray-700">{item.description || "—"}</p><p className="text-xs text-gray-500">Added by {item.added_by?.name || "System"}</p></article>)}</div>
          <div className="card hidden overflow-x-auto lg:block"><table className="w-full min-w-[800px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr>{["Employee", "Added", "Hours", "Source", "Details", "Added by"].map((item) => <th className="px-3 py-3" key={item}>{item}</th>)}</tr></thead><tbody>
          {credits.data.map((item) => <tr className="border-t" key={item.id}><td className="px-3 py-3 font-medium">{item.employee?.name || "Employee unavailable"}<span className="block text-xs font-normal text-gray-500">{item.employee?.employee_code || "—"}</span></td><td className="px-3 py-3">{formatDate(item.created_at)}</td><td className="px-3 py-3">{formatMinutes(item.minutes)}</td><td className="px-3 py-3 capitalize">{item.source === "attendance" ? "Attendance" : "Manual"}</td><td className="px-3 py-3">{item.description || "—"}</td><td className="px-3 py-3">{item.added_by?.name || "System"}</td></tr>)}
        </tbody></table></div>
        </>}
        <Pagination label={`${credits?.total ?? 0} credits`} page={credits?.current_page ?? creditPage} lastPage={credits?.last_page ?? 1} previous={() => setCreditPage((value) => Math.max(1, value - 1))} next={() => setCreditPage((value) => value + 1)} />
      </section>
    </>}
    {rejectId !== null && <form className="card space-y-3 border border-red-200 p-4" onSubmit={(event) => { event.preventDefault(); void review(rejectId, "reject", reviewNote); }}><h2 className="font-semibold">Reject use request</h2><label className="block text-sm">Review note (required)<textarea className="input mt-1 min-h-20" required maxLength={1000} value={reviewNote} onChange={(event) => setReviewNote(event.target.value)} /></label><div className="flex gap-2"><button className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={active !== null || !reviewNote.trim()}>{active === rejectId ? "Saving…" : "Confirm rejection"}</button><button type="button" className="rounded-lg border px-4 py-2 text-sm" disabled={active !== null} onClick={() => setRejectId(null)}>Cancel</button></div></form>}
  </div>;
}

function StatusBadge({ status }: { status?: string }) {
  const value = status || "unknown";
  const tone = value === "approved" ? "bg-green-100 text-green-800" : value === "rejected" ? "bg-red-100 text-red-800" : "bg-amber-100 text-amber-900";
  return <span className={`rounded-full px-2.5 py-1 text-xs font-semibold capitalize ${tone}`}>{value}</span>;
}

function MobileValue({ label, value }: { label: string; value: string }) {
  return <div className="rounded-lg bg-gray-50 px-3 py-2"><p className="text-[11px] font-medium text-gray-500">{label}</p><p className="mt-0.5 break-words text-sm font-semibold text-gray-800">{value}</p></div>;
}

function Pagination({ label, page, lastPage, previous, next }: { label: string; page: number; lastPage: number; previous: () => void; next: () => void }) {
  return <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-gray-600"><span>{label} · Page {page} of {lastPage}</span><div className="flex gap-2"><button className="rounded-lg border px-3 py-2 disabled:opacity-50" disabled={page <= 1} onClick={previous}>Previous</button><button className="rounded-lg border px-3 py-2 disabled:opacity-50" disabled={page >= lastPage} onClick={next}>Next</button></div></div>;
}
