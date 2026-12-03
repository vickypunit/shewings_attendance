"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import { formatDate, formatTime } from "@/lib/date-format";
import { formatMinutes } from "@/lib/normalize";
import { downloadCsv } from "@/lib/csv-download";
import { AdminAttendanceEvidence } from "./AdminAttendanceEvidence";

type Evidence = { photo_url?: string | null; latitude?: number | string | null; longitude?: number | string | null; accuracy_m?: number | string | null; captured_at?: string | null } | null;
type Row = { id: number | string; attendance_date?: string; date?: string; type?: string; person?: { id?: number | string; name?: string; code?: string; department?: string }; employee_name?: string; employee_code?: string; department?: string; check_in?: string | null; check_out?: string | null; working_hours?: number | string | null; worked_minutes?: number | null; extra_minutes?: number | null; short_minutes?: number | null; shift?: { name?: string; start?: string; end?: string } | null; day_part?: string | null; is_weekly_off_work?: boolean; extra_day_credit?: { units?: number; status?: string } | null; status?: string; is_late?: boolean; source?: string | null; notes?: string | null; evidence?: { check_in?: Evidence; check_out?: Evidence } | null };
type Payload = { data?: { data?: Row[]; current_page?: number; last_page?: number; per_page?: number; total?: number }; summary?: { total?: number; total_extra_minutes?: number; total_short_minutes?: number; counts?: Record<string, number>; by_department?: Record<string, Record<string, number>> }; message?: string; errors?: Record<string, string[]>; code?: string };
const todayIndia = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
const currentMonth = () => todayIndia().slice(0, 7);
const statusText: Record<string, string> = { present: "Present", late: "Late", absent: "Absent", on_leave: "On leave", holiday: "Holiday", weekly_off: "Week off" };

export function AdminAttendanceClient({ mode, personId }: { mode: "overview" | "list" | "person"; personId?: string }) {
  const router = useRouter(); const pathname = usePathname(); const params = useSearchParams();
  const [payload, setPayload] = useState<Payload | null>(null); const [error, setError] = useState(""); const [loading, setLoading] = useState(true); const [openFilters, setOpenFilters] = useState(false);
  const [exporting, setExporting] = useState(false); const [exportError, setExportError] = useState(""); const [filterError, setFilterError] = useState("");
  const query = params.toString();
  const requestQuery = useMemo(() => {
    if (mode === "overview") return `date=${todayIndia()}&per_page=50`;
    const p = new URLSearchParams(query);
    if (mode === "person") { p.delete("date"); p.delete("from"); p.delete("to"); p.set("month", p.get("month") || currentMonth()); p.set("per_page", "100"); p.set(params.get("type") === "intern" ? "intern_id" : "employee_id", personId || ""); }
    else {
      if (!p.has("date") && !p.has("month") && !p.has("from") && !p.has("to")) p.set("date", todayIndia());
      p.set("per_page", "50");
    }
    return p.toString();
  }, [mode, query]);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await fetch(`/api/admin/attendance?${requestQuery}`, { cache: "no-store" });
      const body = await res.json().catch(() => null);
      if (res.status === 401) { window.location.assign("/login?expired=1"); return; }
      if (!res.ok) { setPayload(null); setError(res.status === 403 ? "You do not have permission to view attendance." : body?.message || "Unable to load attendance."); }
      else { setPayload(body); setError(""); }
    } catch { setError("Could not connect to the service. Please try again."); }
    setLoading(false);
  }, [requestQuery]);
  useEffect(() => { void load(); }, [load]);
  const rows = useMemo(() => {
    const records = payload?.data?.data ?? [];
    return [...records].sort((a, b) => {
      const dateA = a.attendance_date || a.date || "";
      const dateB = b.attendance_date || b.date || "";
      return dateB.localeCompare(dateA);
    });
  }, [payload?.data?.data]);
  const summary = payload?.summary;
  const page = payload?.data?.current_page ?? Number(params.get("page") || 1);
  const lastPage = payload?.data?.last_page ?? 1;
  const listDescription = params.has("month")
    ? `Showing records for ${params.get("month")} · India time`
    : params.has("from") || params.has("to")
      ? `Showing records ${params.get("from") ? `from ${formatDate(params.get("from"))}` : ""}${params.has("from") && params.has("to") ? " " : ""}${params.get("to") ? `to ${formatDate(params.get("to"))}` : ""} · India time`
      : `Showing records for ${formatDate(params.get("date") || todayIndia())} · India time`;
  function changeParams(next: URLSearchParams) { next.delete("page"); router.push(`${pathname}${next.size ? `?${next}` : ""}`); }
  function submitFilters(form: FormData) {
    const next = new URLSearchParams();
    const dateMode = String(form.get("date_mode") || "date");
    if (dateMode === "date" && form.get("date")) next.set("date", String(form.get("date")));
    if (dateMode === "month" && form.get("month")) next.set("month", String(form.get("month")));
    if (dateMode === "range") { if (form.get("from")) next.set("from", String(form.get("from"))); if (form.get("to")) next.set("to", String(form.get("to"))); }
    for (const key of ["department", "status", "type"] as const) { const value = String(form.get(key) || ""); if (value) next.set(key, value); }
    if (form.get("has_extra") === "1") next.set("has_extra", "1");
    const personId = String(form.get("person_id") || ""); const type = String(form.get("type") || "");
    if (personId && !type) { setFilterError("Choose Employee or Intern before filtering by person ID."); return; }
    setFilterError("");
    if (personId && type) next.set(type === "intern" ? "intern_id" : "employee_id", personId);
    router.push(`${pathname}?${next}`);
  }
  async function downloadFilteredAttendance() {
    setExporting(true); setExportError("");
    try {
      const exportParams = new URLSearchParams(requestQuery);
      exportParams.set("per_page", "100"); exportParams.set("page", "1");
      const allRows: Row[] = [];
      let pageNumber = 1; let last = 1;
      while (pageNumber <= last) {
        exportParams.set("page", String(pageNumber));
        const response = await fetch(`/api/admin/attendance?${exportParams}`, { cache: "no-store" });
        const body = await response.json().catch(() => null);
        if (response.status === 401) { window.location.assign("/login?expired=1"); return; }
        if (!response.ok) throw new Error(body?.message || "Could not download attendance.");
        const pageData = body?.data;
        if (Array.isArray(pageData?.data)) allRows.push(...pageData.data as Row[]);
        last = Math.max(1, Number(pageData?.last_page) || 1);
        pageNumber += 1;
      }
      const headers = ["Name", "Code", "Type", "Department", "Date", "Shift", "Check-in", "Check-out", "Worked", "Extra minutes", "Short minutes", "Day part", "Status", "Late", "Extra day units", "Extra day status", "Check-in latitude", "Check-in longitude", "Check-in accuracy m", "Check-in captured at", "Check-out latitude", "Check-out longitude", "Check-out accuracy m", "Check-out captured at"];
      const csvRows = allRows.map((row) => {
        const name = row.person?.name || row.employee_name || "Unknown";
        const checkInEvidence = row.evidence?.check_in;
        const checkOutEvidence = row.evidence?.check_out;
        return [name, row.person?.code || row.employee_code, row.type || "employee", row.department || row.person?.department, row.attendance_date || row.date, row.shift ? `${row.shift.name || "Shift"} ${row.shift.start || ""}-${row.shift.end || ""}` : "", formatTime(row.check_in), formatTime(row.check_out), formatMinutes(row.worked_minutes), row.extra_minutes, row.short_minutes, row.day_part, row.status, row.is_late ? "Yes" : "No", row.extra_day_credit?.units, row.extra_day_credit?.status, checkInEvidence?.latitude, checkInEvidence?.longitude, checkInEvidence?.accuracy_m, checkInEvidence?.captured_at, checkOutEvidence?.latitude, checkOutEvidence?.longitude, checkOutEvidence?.accuracy_m, checkOutEvidence?.captured_at];
      });
      const selectedPeriod = exportParams.get("date") || exportParams.get("month") || [exportParams.get("from"), exportParams.get("to")].filter(Boolean).join("_to_") || "filtered";
      downloadCsv(`attendance_${selectedPeriod}.csv`, headers, csvRows);
    } catch (cause) {
      setExportError(cause instanceof Error ? cause.message : "Could not download attendance.");
    } finally { setExporting(false); }
  }
  if (mode === "overview") return <>
    <div><h1 className="text-2xl font-semibold">Attendance overview</h1><p className="mt-1 text-sm text-gray-500">Today's records · {formatDate(todayIndia())} (India time)</p></div>
    {error ? <ErrorBox message={error} retry={() => void load()} /> : loading ? <Skeleton /> : <>
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-7">{[["Present", summary?.counts?.present], ["Late", summary?.counts?.late], ["Absent", summary?.counts?.absent], ["On Leave", summary?.counts?.on_leave], ["Total", summary?.total], ["Total extra hours", summary?.total_extra_minutes], ["Total short hours", summary?.total_short_minutes]].map(([label, value]) => <div className="card p-4" key={String(label)}><p className="text-sm text-gray-500">{label}</p><p className="mt-1 text-2xl font-semibold">{label === "Total extra hours" || label === "Total short hours" ? formatMinutes(typeof value === "number" ? value : null) : value ?? 0}</p></div>)}</div>
      <section className="card p-4"><h2 className="mb-3 font-semibold">Department breakdown</h2><div className="space-y-2 sm:hidden">{Object.entries(summary?.by_department ?? {}).map(([name, counts]) => <article key={name} className="rounded-lg bg-gray-50 p-3"><h3 className="truncate text-sm font-semibold">{name}</h3><div className="mt-2 grid grid-cols-2 gap-x-4 gap-y-1 text-xs text-gray-600"><span>Present <b className="text-gray-900">{counts.present ?? 0}</b></span><span>Late <b className="text-gray-900">{counts.late ?? 0}</b></span><span>Absent <b className="text-gray-900">{counts.absent ?? 0}</b></span><span>On leave <b className="text-gray-900">{counts.on_leave ?? 0}</b></span></div></article>)}</div><div className="hidden overflow-x-auto sm:block"><table className="w-full min-w-[500px] text-left text-sm"><thead><tr className="border-b text-gray-500"><th className="p-2">Department</th><th className="p-2">Present</th><th className="p-2">Late</th><th className="p-2">Absent</th><th className="p-2">On leave</th></tr></thead><tbody>{Object.entries(summary?.by_department ?? {}).map(([name, c]) => <tr key={name} className="border-b last:border-0"><td className="p-2">{name}</td><td className="p-2">{c.present ?? 0}</td><td className="p-2">{c.late ?? 0}</td><td className="p-2">{c.absent ?? 0}</td><td className="p-2">{c.on_leave ?? 0}</td></tr>)}</tbody></table></div></section>
      <section><div className="mb-3 flex items-center justify-between"><h2 className="font-semibold">Today's attendance</h2><Link className="text-sm font-semibold text-brand" href="/admin/attendance">Full list →</Link></div><AttendanceRecordList rows={rows} /></section>
    </>}</>;

  if (mode === "person") return <><Link className="text-sm text-brand" href="/admin/attendance">← Back to attendance</Link><div><h1 className="text-2xl font-semibold">{rows[0]?.person?.name || rows[0]?.employee_name || "Employee attendance"}</h1><p className="mt-1 text-sm text-gray-500">Monthly attendance · India time</p><label className="mt-3 inline-flex items-center gap-2 text-sm">Month<input className="input w-auto" type="month" value={params.get("month") || currentMonth()} onChange={e => { const n = new URLSearchParams(query); n.set("month", e.target.value); changeParams(n); }} /></label></div>
    {summary && <SummaryStrip counts={summary.counts} total={summary.total} extra={summary.total_extra_minutes} short={summary.total_short_minutes} />}{error ? <ErrorBox message={error} retry={() => void load()} /> : loading ? <Skeleton /> : <AttendanceRecordList rows={rows} />}</>;

  return <><div className="flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-semibold">Attendance</h1><p className="mt-1 text-sm text-gray-500">{listDescription}</p></div><div className="flex flex-wrap gap-2"><button type="button" className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-800" onClick={() => router.push(`${pathname}?date=${todayIndia()}`)}>Today</button><button type="button" className="rounded-xl border border-gray-300 bg-white px-4 py-3 text-sm font-semibold text-gray-800 disabled:opacity-60" onClick={() => void downloadFilteredAttendance()} disabled={exporting || loading}>{exporting ? "Preparing CSV…" : "Download CSV"}</button><button className="btn-primary" onClick={() => setOpenFilters(v => !v)} aria-expanded={openFilters}>{openFilters ? "Hide filters" : "Filters"}</button></div></div>
    {exportError && <p className="text-sm text-red-700" role="alert">{exportError}</p>}
    {openFilters && <form className="card grid grid-cols-1 gap-3 p-4 sm:grid-cols-2 lg:grid-cols-4" action={undefined} onSubmit={e => { e.preventDefault(); submitFilters(new FormData(e.currentTarget)); }}><label className="text-sm">Date mode<select name="date_mode" className="input mt-1" defaultValue={params.has("month") ? "month" : params.has("from") || params.has("to") ? "range" : "date"}><option value="date">Single date</option><option value="range">Date range</option><option value="month">Month</option></select></label><label className="text-sm">Date<input name="date" type="date" defaultValue={params.get("date") || todayIndia()} className="input mt-1" /></label><label className="text-sm">From<input name="from" type="date" defaultValue={params.get("from") || ""} className="input mt-1" /></label><label className="text-sm">To<input name="to" type="date" defaultValue={params.get("to") || ""} className="input mt-1" /></label><label className="text-sm">Month<input name="month" type="month" defaultValue={params.get("month") || ""} className="input mt-1" /></label><label className="text-sm">Department (name or ID)<input name="department" defaultValue={params.get("department") || ""} className="input mt-1" /></label><label className="text-sm">Status<select name="status" defaultValue={params.get("status") || ""} className="input mt-1"><option value="">All statuses</option><option value="present">Present</option><option value="late">Late</option><option value="absent">Absent</option><option value="on_leave">On leave</option></select></label><label className="text-sm">Person type<select name="type" defaultValue={params.get("type") || ""} className="input mt-1"><option value="">All employees & interns</option><option value="employee">Employee</option><option value="intern">Intern</option></select></label><label className="text-sm">Person ID<input name="person_id" type="number" min="1" defaultValue={params.get("employee_id") || params.get("intern_id") || ""} className="input mt-1" placeholder="Select type to filter one person" /></label><label className="flex items-center gap-2 text-sm"><input name="has_extra" type="checkbox" value="1" defaultChecked={params.get("has_extra") === "1"} />Extra hours only</label><div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4"><button className="btn-primary" type="submit">Apply filters</button></div>{filterError && <p className="text-sm text-red-700 sm:col-span-2 lg:col-span-4" role="alert">{filterError}</p>}</form>}
    {summary && <SummaryStrip counts={summary.counts} total={summary.total} extra={summary.total_extra_minutes} short={summary.total_short_minutes} />}{error ? <ErrorBox message={error} retry={() => void load()} /> : loading ? <Skeleton /> : <><AttendanceRecordList rows={rows} /><div className="flex flex-wrap items-center justify-between gap-3"><span className="text-sm text-gray-500">{payload?.data?.total ?? 0} records · Page {page} of {lastPage}</span><div className="flex gap-2"><button disabled={page <= 1} className="rounded-lg border px-4 py-2 disabled:opacity-50" onClick={() => { const n = new URLSearchParams(query); n.set("page", String(page - 1)); router.push(`${pathname}?${n}`); }}>Previous</button><button disabled={page >= lastPage} className="rounded-lg border px-4 py-2 disabled:opacity-50" onClick={() => { const n = new URLSearchParams(query); n.set("page", String(page + 1)); router.push(`${pathname}?${n}`); }}>Next</button></div></div></>}</>;
}

function SummaryStrip({ counts = {}, total = 0, extra = 0, short = 0 }: { counts?: Record<string, number>; total?: number; extra?: number; short?: number }) { return <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">{[["Total", total, false], ["Present", counts.present, false], ["Late", counts.late, false], ["Absent", counts.absent, false], ["On leave", counts.on_leave, false], ["Total extra hours", extra, true], ["Total short hours", short, true]].map(([k, v, minutes]) => <div className="card p-3" key={String(k)}><div className="text-xs text-gray-500">{k}</div><div className="text-lg font-semibold">{minutes ? formatMinutes(typeof v === "number" ? v : null) : v ?? 0}</div></div>)}</div>; }
function AttendanceRecordList({ rows }: { rows: Row[] }) {
  if (!rows.length) return <RecordTable rows={rows} />;
  return <>
    <ul className="space-y-3 xl:hidden" aria-label="Attendance records">
      {rows.map((row) => <MobileAttendanceCard row={row} key={row.id} />)}
    </ul>
    <div className="hidden xl:block"><RecordTable rows={rows} /></div>
  </>;
}

function MobileAttendanceCard({ row }: { row: Row }) {
  const personType = row.type === "intern" ? "intern" : "employee";
  const dateValue = row.attendance_date || row.date;
  const name = row.person?.name || row.employee_name || "Unknown";
  const missingPunch = row.check_in && !row.check_out ? "Check-out missing" : row.check_out && !row.check_in ? "Check-in missing" : null;
  const noCheckout = !!row.check_in && !row.check_out;
  const dayPart = row.day_part === "first_half" ? "First half" : row.day_part === "second_half" ? "Second half" : row.day_part === "full" ? "Full day" : null;
  const detailHref = row.person?.id ? `/admin/attendance/${encodeURIComponent(String(row.person.id))}?type=${personType}&month=${(dateValue || currentMonth()).slice(0, 7)}` : null;

  return <li className="card overflow-hidden p-4">
    <div className="flex items-start justify-between gap-2">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold text-gray-900">{detailHref ? <Link className="hover:text-brand hover:underline" href={detailHref}>{name}</Link> : name}</p>
        <p className="mt-0.5 text-xs text-gray-500">{row.person?.code || row.employee_code || "—"} · {personType} · {formatDate(dateValue)}</p>
        {(row.department || row.person?.department) && <p className="mt-0.5 truncate text-xs text-gray-500">{row.department || row.person?.department}</p>}
      </div>
      <StatusBadge status={row.status} />
    </div>
    {row.shift && <p className="mt-3 text-xs text-gray-600">{row.shift.name || "Shift"} · {formatTime(row.shift.start)}–{formatTime(row.shift.end)}</p>}
    {missingPunch && <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">{missingPunch}</p>}
    <div className="mt-3 grid grid-cols-2 gap-2">
      <MobileData label="Check-in" value={formatTime(row.check_in)} />
      <MobileData label="Check-out" value={formatTime(row.check_out)} />
      <MobileData label="Worked" value={missingPunch || formatMinutes(noCheckout ? null : row.worked_minutes)} />
      <MobileData label="Extra / short" value={noCheckout ? "—" : `${formatMinutes(row.extra_minutes)} / ${formatMinutes(row.short_minutes)}`} />
    </div>
    <div className="mt-3 flex flex-wrap gap-1.5">
      {row.is_late && <span className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-800">Late</span>}
      {dayPart && <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-medium text-gray-700">{dayPart}</span>}
      {row.is_weekly_off_work && <span className="rounded-full bg-purple-50 px-2.5 py-1 text-xs font-semibold text-purple-800">Weekly off work</span>}
      {row.extra_day_credit && <span className="rounded-full bg-blue-50 px-2.5 py-1 text-xs font-semibold text-blue-800">Extra Day: {row.extra_day_credit.units ?? "—"} ({row.extra_day_credit.status || "unknown"})</span>}
    </div>
    {(row.evidence?.check_in || row.evidence?.check_out) && <details className="mt-3 border-t border-gray-100 pt-3"><summary className="cursor-pointer text-sm font-semibold text-brand">Attendance evidence</summary><div className="mt-3 grid gap-2">{row.evidence?.check_in && <AdminAttendanceEvidence evidence={row.evidence.check_in} event="Check-in" />}{row.evidence?.check_out && <AdminAttendanceEvidence evidence={row.evidence.check_out} event="Check-out" />}</div></details>}
  </li>;
}

function MobileData({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-lg bg-gray-50 px-3 py-2"><p className="text-[11px] font-medium text-gray-500">{label}</p><p className="mt-0.5 truncate text-sm font-semibold tabular-nums text-gray-800">{value}</p></div>;
}

function RecordTable({ rows }: { rows: Row[] }) { if (!rows.length) return <div className="card p-8 text-center text-sm text-gray-500">No records match these filters.</div>; return <div className="card max-w-full overflow-x-auto overscroll-x-contain"><table className="w-full min-w-[1700px] text-left text-sm"><thead className="bg-gray-50 text-xs uppercase text-gray-500"><tr>{["Name", "Code", "Type", "Department", "Date", "Shift", "Check-in", "Check-out", "Evidence", "Worked", "Extra hours", "Short", "Day part", "Status", "Late", "Extra Day"].map(x => <th key={x} className="px-3 py-3">{x}</th>)}</tr></thead><tbody>{rows.map(row => { const personType = row.type === "intern" ? "intern" : "employee"; const name = row.person?.name || row.employee_name || "Unknown"; const id = row.person?.id; const dateValue = row.attendance_date || row.date; const missingPunch = row.check_in && !row.check_out ? "Check-out missing" : row.check_out && !row.check_in ? "Check-in missing" : null; const missingOut = !!row.check_in && !row.check_out; const dayPart = row.day_part === "first_half" ? "First half" : row.day_part === "second_half" ? "Second half" : row.day_part === "full" ? "Full" : "—"; return <tr key={row.id} className="border-t"><td className="px-3 py-3 font-medium">{id ? <Link className="text-brand hover:underline" href={`/admin/attendance/${encodeURIComponent(String(id))}?type=${personType}&month=${(dateValue || currentMonth()).slice(0,7)}`}>{name}</Link> : name}</td><td className="px-3 py-3">{row.person?.code || row.employee_code || "—"}</td><td className="px-3 py-3 capitalize">{personType}</td><td className="px-3 py-3">{row.department || row.person?.department || "—"}</td><td className="px-3 py-3">{formatDate(dateValue)}</td><td className="px-3 py-3">{row.shift ? <><span className="block font-medium">{row.shift.name || "Shift"}</span><span className="text-xs text-gray-500">{formatTime(row.shift.start)}–{formatTime(row.shift.end)}</span></> : "—"}</td><td className="px-3 py-3">{formatTime(row.check_in)}</td><td className="px-3 py-3">{formatTime(row.check_out)}</td><td className="px-3 py-3 align-top"><div className="flex gap-2">{row.evidence?.check_in && <AdminAttendanceEvidence evidence={row.evidence.check_in} event="Check-in" />}{row.evidence?.check_out && <AdminAttendanceEvidence evidence={row.evidence.check_out} event="Check-out" />}{!row.evidence?.check_in && !row.evidence?.check_out && <span className="text-gray-400">—</span>}</div></td><td className="px-3 py-3">{missingPunch || formatMinutes(missingOut ? null : row.worked_minutes)}</td><td className="px-3 py-3">{formatMinutes(row.extra_minutes)}</td><td className="px-3 py-3">{missingOut ? "—" : row.short_minutes != null && row.short_minutes > 0 ? <span className="rounded-full bg-amber-100 px-2 py-1 font-semibold text-amber-900">-{formatMinutes(row.short_minutes)}</span> : formatMinutes(row.short_minutes)}</td><td className="px-3 py-3"><span className="rounded-full bg-gray-100 px-2 py-1 text-xs font-semibold">{dayPart}</span>{row.is_weekly_off_work && <span className="mt-1 block whitespace-nowrap rounded-full bg-purple-50 px-2 py-1 text-xs font-semibold text-purple-800">Weekly off work</span>}</td><td className="px-3 py-3"><StatusBadge status={row.status} />{missingPunch && <span className="mt-1 block text-xs font-medium text-amber-800">{missingPunch}</span>}</td><td className="px-3 py-3">{row.is_late ? "Late" : "—"}</td><td className="px-3 py-3">{row.extra_day_credit ? <span className="whitespace-nowrap rounded-full bg-blue-50 px-2 py-1 text-xs font-semibold capitalize text-blue-800">Extra Day: {row.extra_day_credit.units ?? "—"} ({row.extra_day_credit.status || "unknown"})</span> : "—"}</td></tr>; })}</tbody></table></div>; }
function StatusBadge({ status }: { status?: string }) { const value = status || "unknown"; const tone = value === "present" ? "bg-green-100 text-green-800" : value === "late" ? "bg-amber-100 text-amber-900" : value === "absent" ? "bg-red-100 text-red-800" : value === "on_leave" ? "bg-blue-100 text-blue-800" : "bg-gray-100 text-gray-700"; return <span className={`inline-flex rounded-full px-2.5 py-1 text-xs font-semibold ${tone}`}>{statusText[value] || value.replaceAll("_", " ")}</span>; }
function ErrorBox({ message, retry }: { message: string; retry: () => void }) { return <div className="card p-6 text-center" role="alert"><p className="text-sm text-red-700">{message}</p><button className="btn-primary mt-3" onClick={retry}>Retry</button></div>; }
function Skeleton() { return <div className="space-y-3" aria-busy="true" aria-label="Loading attendance">{[1,2,3].map(i => <div className="card h-16 animate-pulse bg-gray-100" key={i} />)}</div>; }
