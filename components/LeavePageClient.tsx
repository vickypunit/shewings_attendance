"use client";

import { AlertCircle, CalendarPlus, CheckCircle2, RefreshCw, X } from "lucide-react";
import { useCallback, useEffect, useMemo, useState, type FormEvent } from "react";
import {
  applyForLeave,
  cancelLeaveRequest,
  getLeaveBalance,
  getLeaveRequests,
  getLeaveTypes,
  type LeaveBalance,
  type EmployeeLeaveBalance,
  type LeaveRequest,
  type LeaveType,
  type ExtraDayCredit,
} from "@/services/leave-api";
import { carryForwardHint, leaveUnitLabel, splitEmployeeBalances } from "@/lib/leave-balance";
import { getAttendancePolicy } from "@/services/attendance-api";
import { extraDayDateError, type ExtraDayPolicy } from "@/lib/extra-day";
import { formatDate } from "@/lib/date-format";
import { todayIn } from "@/lib/utils";

type PageError = { message: string; forbidden?: boolean } | null;

export function LeavePageClient({ employeeType }: { employeeType: string | null }) {
  const isIntern = /intern/i.test(employeeType ?? "");
  const [types, setTypes] = useState<LeaveType[]>([]);
  const [balance, setBalance] = useState<LeaveBalance | null>(null);
  const [requests, setRequests] = useState<LeaveRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [cancellingId, setCancellingId] = useState<string | null>(null);
  const [error, setError] = useState<PageError>(null);
  const [notice, setNotice] = useState<{ kind: "success" | "error"; message: string } | null>(null);
  const [leaveTypeId, setLeaveTypeId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [reason, setReason] = useState("");
  const [halfDay, setHalfDay] = useState(false);
  const [supportingDocument, setSupportingDocument] = useState<File | null>(null);
  const [extraDayPolicy, setExtraDayPolicy] = useState<ExtraDayPolicy | null>(null);
  const [extraDayPolicyLoaded, setExtraDayPolicyLoaded] = useState(false);

  const selectedType = useMemo(() => types.find((type) => String(type.id) === leaveTypeId) ?? null, [types, leaveTypeId]);
  const employeeBalances = !isIntern ? (balance?.balances ?? []) : [];
  const { paid: paidBalances, unpaid: unpaidBalances } = splitEmployeeBalances(employeeBalances);
  const orderedTypes = useMemo(() => {
    if (isIntern) return types;
    const priority = new Map(employeeBalances.map((item, index) => [item.code, index]));
    return [...types].sort((a, b) => Number(b.paid) - Number(a.paid) || (priority.get(a.code) ?? Number.MAX_SAFE_INTEGER) - (priority.get(b.code) ?? Number.MAX_SAFE_INTEGER));
  }, [employeeBalances, isIntern, types]);
  const selectedBalance = selectedType ? employeeBalances.find((item) => item.code === selectedType.code) ?? null : null;
  const isExtraDay = !isIntern && selectedType?.code === "EXTRA_DAY";
  const extraDayCredits: ExtraDayCredit[] = !isIntern ? balance?.extra_day_credits ?? [] : [];
  const extraDateError = isExtraDay && fromDate
    ? extraDayPolicyLoaded ? extraDayDateError(fromDate, extraDayPolicy) : "Loading the holiday and weekly-off calendar…"
    : null;

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    const [typesResult, requestsResult, balanceResult] = await Promise.all([
      getLeaveTypes(), getLeaveRequests(), getLeaveBalance(),
    ]);
    const results = [typesResult, requestsResult, ...(balanceResult ? [balanceResult] : [])];
    const forbidden = results.some((result) => !result.ok && (result.error.status === 403 || result.error.code === "forbidden"));
    if (forbidden) {
      const rejected = results.find((result) => !result.ok && (result.error.status === 403 || result.error.code === "forbidden"));
      setError({ message: rejected && !rejected.ok ? rejected.error.message : "You do not have access to leave requests." });
    } else {
      const failed = results.find((result) => !result.ok);
      if (failed && !failed.ok) setError({ message: failed.error.message });
      else {
        if (typesResult.ok) setTypes(Array.isArray(typesResult.data) ? typesResult.data : []);
        if (balanceResult?.ok) setBalance(balanceResult.data);
        if (requestsResult.ok) setRequests(Array.isArray(requestsResult.data) ? requestsResult.data : []);
      }
    }
    setLoading(false);
  }, [isIntern]);

  useEffect(() => { void load(); }, [load]);

  useEffect(() => {
    if (isIntern) return;
    let active = true;
    void getAttendancePolicy().then((result) => {
      if (!active) return;
      setExtraDayPolicyLoaded(true);
      if (result.ok) setExtraDayPolicy({ weekly_off_days: result.data.weeklyOffDays, holidays: result.data.holidays as Array<{ date?: unknown }> });
    });
    return () => { active = false; };
  }, [isIntern]);

  useEffect(() => {
    if (!selectedType?.half_day_allowed && halfDay) setHalfDay(false);
  }, [selectedType, halfDay]);

  async function handleApply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    if (!reason.trim()) {
      setNotice({ kind: "error", message: "Please enter a reason for your leave." });
      return;
    }
    if (!leaveTypeId) {
      setNotice({ kind: "error", message: "Please select a leave type." });
      return;
    }
    if (isExtraDay && (fromDate !== toDate || !fromDate || extraDateError)) {
      setNotice({ kind: "error", message: extraDateError || "Extra Day Leave must be requested for one date." });
      return;
    }
    setSubmitting(true);
    const result = await applyForLeave({ leave_type_id: leaveTypeId, from_date: fromDate, to_date: toDate, half_day: halfDay, reason: reason.trim(), supporting_document: supportingDocument });
    if (result.ok) {
      setNotice({ kind: "success", message: result.message || "Leave request submitted successfully." });
      setFromDate("");
      setToDate("");
      setReason("");
      setHalfDay(false);
      setSupportingDocument(null);
      await load();
    } else {
      const forbidden = result.error.status === 403 || result.error.code === "forbidden";
      if (forbidden) setError({ message: result.error.message });
      const fieldMessages = Object.entries(result.error.fields ?? {}).flatMap(([field, messages]) =>
        (Array.isArray(messages) ? messages : []).map((message) => `${field.replaceAll("_", " ")}: ${message}`)
      );
      setNotice({ kind: "error", message: fieldMessages.length ? fieldMessages.join(" ") : result.error.message });
    }
    setSubmitting(false);
  }

  async function handleCancel(request: LeaveRequest) {
    if (!window.confirm("Cancel this pending leave request?")) return;
    setNotice(null);
    setCancellingId(String(request.id));
    const result = await cancelLeaveRequest(request.id);
    if (result.ok) {
      setNotice({ kind: "success", message: result.message || "Leave request cancelled." });
      await load();
    } else {
      const forbidden = result.error.status === 403 || result.error.code === "forbidden";
      if (forbidden) setError({ message: result.error.message });
      setNotice({ kind: "error", message: result.error.message });
    }
    setCancellingId(null);
  }

  if (error?.forbidden) {
    return <div className="card flex flex-col items-center gap-3 p-8 text-center" role="alert"><AlertCircle className="h-9 w-9 text-brand" /><h1 className="text-lg font-semibold text-gray-900">{error.message}</h1></div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-xl font-semibold text-gray-900">Leave</h1>
        <p className="mt-1 text-sm text-gray-500">Check your balance and manage leave requests.</p>
      </div>

      {error && <div className="flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800" role="alert"><AlertCircle className="mt-0.5 h-4 w-4 shrink-0" /><span>{error.message}</span><button className="ml-auto underline" onClick={() => void load()}>Retry</button></div>}
      {notice && <div className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${notice.kind === "success" ? "border-green-200 bg-green-50 text-green-800" : "border-red-200 bg-red-50 text-red-800"}`} role={notice.kind === "success" ? "status" : "alert"}>{notice.kind === "success" ? <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" /> : <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />}<span>{notice.message}</span><button aria-label="Dismiss message" className="ml-auto" onClick={() => setNotice(null)}><X className="h-4 w-4" /></button></div>}

      {isIntern ? <section aria-labelledby="balance-heading" className="space-y-3">
        <div className="flex items-center justify-between"><h2 id="balance-heading" className="text-base font-semibold text-gray-900">Leave balance{balance?.year ? ` · ${balance.year}` : ""}</h2>{loading && <span className="text-xs text-gray-500">Loading…</span>}</div>
        {!loading && (balance?.types?.length ?? 0) === 0 ? <div className="card p-5 text-sm text-gray-500">No leave balance available.</div> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {(balance?.types ?? []).map((item) => <article className="card p-4" key={item.leave_type_id}>
            <div className="mb-3 flex items-center justify-between gap-2"><h3 className="truncate font-semibold text-gray-900">{item.name}</h3><span className="rounded-full bg-gray-100 px-2 py-0.5 text-xs text-gray-600">{item.paid ? "Paid" : "Unpaid"}</span></div>
            <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm">
              <BalanceMetric label="Allotted" value={item.allotted} />
              <BalanceMetric label="Used" value={item.used} />
              <BalanceMetric label="Pending" value={item.pending} />
              <BalanceMetric label="Available" value={item.available} emphasize />
            </dl>
          </article>)}
        </div>}
      </section> : <>
        <section aria-labelledby="paid-heading" className="space-y-3">
          <div className="flex items-center justify-between"><h2 id="paid-heading" className="text-base font-semibold text-gray-900">Paid leave{balance?.year ? ` · ${balance.year}` : ""}</h2>{loading && <span className="text-xs text-gray-500">Loading…</span>}</div>
          {!loading && paidBalances.length === 0 ? <div className="card p-5 text-sm text-gray-500">No paid leave balances available.</div> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{paidBalances.map((item) => item.code === "EXTRA_DAY" ? <ExtraDayBalanceCard item={item} key={item.code} credits={extraDayCredits} /> : <PaidBalanceCard item={item} key={item.code} />)}</div>}
        </section>
        <section aria-labelledby="unpaid-heading" className="space-y-3">
          <h2 id="unpaid-heading" className="text-base font-semibold text-gray-900">Unpaid leave types</h2>
          {!loading && unpaidBalances.length === 0 ? <div className="card p-4 text-sm text-gray-500">No unpaid leave types available.</div> : <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">{loading ? <div className="card p-4 text-sm text-gray-500">Loading leave types…</div> : unpaidBalances.map((item) => <article className="card p-4" key={item.code}><div className="mb-3 flex items-center justify-between gap-2"><h3 className="truncate font-semibold text-gray-900">{item.name}</h3><UnpaidBadge /></div><p className="mb-3 text-xs text-gray-500">This leave is unpaid and will be deducted from your salary.</p>{(item.used > 0 || item.pending > 0) && <p className="text-sm text-gray-600">{item.used > 0 && `Used: ${item.used} ${leaveUnitLabel(item.unit)}`}{item.used > 0 && item.pending > 0 && " · "}{item.pending > 0 && `Pending: ${item.pending} ${leaveUnitLabel(item.unit)}`}</p>}</article>)}</div>}
        </section>
      </>}

      <section aria-labelledby="apply-heading" className="card p-4 sm:p-6">
        <div className="mb-4 flex items-center gap-2"><CalendarPlus className="h-5 w-5 text-brand" /><h2 id="apply-heading" className="text-base font-semibold text-gray-900">Apply for leave</h2></div>
        <form className="grid grid-cols-1 gap-4 sm:grid-cols-2" onSubmit={handleApply}>
          <label className="space-y-1.5 text-sm font-medium text-gray-700 sm:col-span-2">Leave type
            <select className="input" required value={leaveTypeId} onChange={(event) => { const nextId = event.target.value; setLeaveTypeId(nextId); const nextType = types.find((item) => String(item.id) === nextId); if (nextType?.code === "EXTRA_DAY" && fromDate) setToDate(fromDate); }} disabled={loading || !!error || types.length === 0}>
              <option value="">Select leave type</option>{orderedTypes.map((type) => <option key={type.id} value={type.id}>{type.name}{type.paid ? " · Paid" : " · Unpaid"}</option>)}
            </select>
          </label>
          {selectedBalance && <div className="rounded-xl bg-gray-50 px-3.5 py-3 text-sm text-gray-700 sm:col-span-2"><span className="font-medium">Available balance: </span>{selectedBalance.available} {leaveUnitLabel(selectedBalance.unit)}</div>}
          {selectedType?.birthday_leave && <p className="text-sm text-blue-800 sm:col-span-2">Available only on your birthday.</p>}
          {selectedType?.paid && selectedBalance && selectedBalance.available <= 0 && <p className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-sm text-amber-900 sm:col-span-2" role="status">{isExtraDay ? "Your Extra Day balance is exhausted. This request may be submitted as unpaid; the server will make the final decision." : "Your paid leave balance is exhausted. This request will be unpaid and deducted from your salary."}</p>}
          <label className="space-y-1.5 text-sm font-medium text-gray-700">From date<input className="input" type="date" required value={fromDate} onChange={(event) => { setFromDate(event.target.value); if (isExtraDay) setToDate(event.target.value); }} /></label>
          <label className="space-y-1.5 text-sm font-medium text-gray-700">To date<input className="input" type="date" required min={fromDate || undefined} value={toDate} disabled={!!isExtraDay} onChange={(event) => setToDate(event.target.value)} /></label>
          {extraDateError && <p className="text-sm text-red-700 sm:col-span-2" role="alert">{extraDateError}</p>}
          <label className="space-y-1.5 text-sm font-medium text-gray-700 sm:col-span-2">Reason<textarea className="input min-h-24 resize-y" required value={reason} onChange={(event) => setReason(event.target.value)} placeholder="Add a reason for your leave" /></label>
          <label className="space-y-1.5 text-sm font-medium text-gray-700 sm:col-span-2">Supporting document (optional)<input className="input" type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={(event) => setSupportingDocument(event.target.files?.[0] ?? null)} /><span className="block text-xs font-normal text-gray-500">PDF, JPG, PNG or WebP, up to 10 MB.</span></label>
          {selectedType?.half_day_allowed && <label className="flex items-center gap-2 text-sm text-gray-700 sm:col-span-2"><input className="h-4 w-4 rounded border-gray-300 accent-brand" type="checkbox" checked={halfDay} onChange={(event) => setHalfDay(event.target.checked)} />Apply as a half-day</label>}
          <div className="sm:col-span-2"><button className="btn-primary w-full sm:w-auto" type="submit" disabled={submitting || loading || !!error || types.length === 0}>{submitting ? "Submitting…" : "Submit request"}</button></div>
        </form>
      </section>

      <section aria-labelledby="requests-heading" className="space-y-3">
        <div className="flex items-center justify-between"><h2 id="requests-heading" className="text-base font-semibold text-gray-900">My leave requests</h2><button className="inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-sm font-medium text-gray-600 hover:bg-gray-100" onClick={() => void load()} disabled={loading}><RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />Refresh</button></div>
        {!loading && requests.length === 0 ? <div className="card p-5 text-sm text-gray-500">No leave requests yet.</div> : <ul className="space-y-3">
          {requests.map((request) => <li key={request.id} className="card p-4 sm:p-5">
            <div className="flex flex-wrap items-start justify-between gap-3"><div><div className="flex flex-wrap items-center gap-2"><h3 className="font-semibold text-gray-900">{request.type}</h3><StatusBadge status={request.status} /></div><p className="mt-1 text-sm text-gray-600">{formatDate(request.from_date)} – {formatDate(request.to_date)} <span className="text-gray-400">·</span> {request.days} {Number(request.days) === 1 ? "day" : "days"}{request.half_day ? " · Half-day" : ""}</p></div>
              <div className="flex items-center gap-2">{typeof request.is_paid === "boolean" ? request.is_paid ? <PaidBadge /> : <UnpaidBadge /> : typeof request.is_paid_snapshot === "boolean" ? request.is_paid_snapshot ? <PaidBadge /> : <UnpaidBadge /> : null}{request.status?.toLowerCase() === "pending" && <button className="rounded-lg border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50 disabled:opacity-60" onClick={() => void handleCancel(request)} disabled={cancellingId === String(request.id)}>{cancellingId === String(request.id) ? "Cancelling…" : "Cancel"}</button>}</div>
            </div>
            <p className="mt-3 whitespace-pre-wrap text-sm text-gray-700">{request.reason}</p>
            {request.remarks && <div className="mt-3 rounded-lg bg-gray-50 px-3 py-2 text-sm"><span className="font-medium text-gray-700">Remarks: </span><span className="text-gray-600">{request.remarks}</span></div>}
          </li>)}
        </ul>}
      </section>
    </div>
  );
}

function BalanceMetric({ label, value, emphasize = false }: { label: string; value: number; emphasize?: boolean }) {
  return <div><dt className="text-xs text-gray-500">{label}</dt><dd className={`mt-0.5 font-semibold tabular-nums ${emphasize ? "text-brand" : "text-gray-800"}`}>{value}</dd></div>;
}

function PaidBalanceCard({ item }: { item: EmployeeLeaveBalance }) {
  const carryHint = carryForwardHint(item.carry_forward);
  return <article className="card p-4">
    <div className="mb-3 flex items-center justify-between gap-2"><div className="min-w-0"><h3 className="truncate font-semibold text-gray-900">{item.name}</h3><p className="mt-1 text-xs text-gray-500">{leaveUnitLabel(item.unit)}</p></div><PaidBadge /></div>
    <dl className="grid grid-cols-2 gap-x-3 gap-y-2 text-sm"><BalanceMetric label="Allotted" value={item.allotted} /><BalanceMetric label="Used" value={item.used} /><BalanceMetric label="Pending" value={item.pending} /><BalanceMetric label="Available" value={item.available} emphasize /></dl>
    {carryHint && <p className="mt-3 text-xs text-gray-500">{carryHint}</p>}
  </article>;
}

function ExtraDayBalanceCard({ item, credits }: { item: EmployeeLeaveBalance; credits: ExtraDayCredit[] }) {
  const today = todayIn("Asia/Kolkata");
  const expiringSoon = (value: string | null) => {
    if (!value) return false;
    const days = (Date.parse(`${value}T00:00:00Z`) - Date.parse(`${today}T00:00:00Z`)) / 86400000;
    return days >= 0 && days <= 7;
  };
  return <article className="card p-4 sm:col-span-2">
    <div className="mb-3 flex items-center justify-between gap-2"><div><h3 className="font-semibold text-gray-900">{item.name}</h3><p className="mt-1 text-xs text-gray-500">day credits</p></div><PaidBadge /></div>
    <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-4"><BalanceMetric label="Earned" value={item.allotted} /><BalanceMetric label="Used" value={item.used} /><BalanceMetric label="Pending" value={item.pending} /><BalanceMetric label="Available" value={item.available} emphasize /></dl>
    {credits.length > 0 && <div className="mt-4 border-t pt-3"><h4 className="mb-2 text-sm font-semibold text-gray-800">Earned credits</h4><ul className="space-y-2">{credits.map((credit, index) => <li key={`${credit.work_date}-${index}`} className={`flex flex-wrap items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm ${expiringSoon(credit.expires_at) ? "bg-amber-50 text-amber-950 ring-1 ring-amber-200" : "bg-gray-50 text-gray-700"}`}><span>{formatDate(credit.work_date)} · {Number(credit.units)} {Number(credit.units) === 1 ? "unit" : "units"}</span><span className="inline-flex items-center gap-2"><span className="rounded-full bg-white px-2 py-0.5 text-xs font-semibold capitalize">{credit.status}</span><span className="text-xs">{credit.expires_at ? `Expires ${formatDate(credit.expires_at)}` : "No expiry date"}</span></span></li>)}</ul></div>}
  </article>;
}

function PaidBadge() { return <span className="rounded-full bg-green-100 px-2.5 py-1 text-xs font-semibold text-green-800">Paid</span>; }
function UnpaidBadge() { return <span className="rounded-full bg-gray-100 px-2.5 py-1 text-xs font-semibold text-gray-700">Unpaid</span>; }

function StatusBadge({ status }: { status: string }) {
  const value = status?.toLowerCase() ?? "";
  const tone = value === "approved" ? "bg-green-50 text-green-700" : value === "rejected" ? "bg-red-50 text-red-700" : value === "cancelled" ? "bg-gray-100 text-gray-600" : "bg-amber-50 text-amber-800";
  return <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold capitalize ${tone}`}>{value || "pending"}</span>;
}

