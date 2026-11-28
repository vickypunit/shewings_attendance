"use client";

import { api, type ApiResult } from "@/lib/api";

export type LeaveType = { id: number | string; name: string; code: string; paid: boolean; half_day_allowed?: boolean; birthday_leave?: boolean };
export type LeaveBalanceType = {
  leave_type_id: number | string;
  name: string;
  code: string;
  paid: boolean;
  allotted: number;
  used: number;
  pending: number;
  available: number;
};
export type EmployeeLeaveBalance = {
  code: string;
  name: string;
  is_paid: boolean;
  unit: "day" | "half_day";
  allotted: number;
  used: number;
  pending: number;
  available: number;
  carry_forward: number;
};
export type LeaveBalance = {
  year: number;
  types?: LeaveBalanceType[];
  balances?: EmployeeLeaveBalance[];
  unpaid_types?: Array<{ leave_type_id: number | string; code: string; name: string; is_paid: false }>;
  extra_day_credits?: ExtraDayCredit[];
};
export type ExtraDayCredit = { work_date: string; units: number | string; status: string; expires_at: string | null };
export type LeaveRequest = {
  id: number | string;
  type: string;
  from_date: string;
  to_date: string;
  days: number;
  half_day: boolean;
  reason: string;
  status: string;
  applied_at: string;
  approved_by: string | null;
  remarks: string | null;
  is_paid?: boolean;
  is_paid_snapshot?: boolean;
};
export type LeaveApiError = { code?: string; message: string; status: number; fields?: Record<string, string[]> };
export type LeaveResult<T> = ApiResult<T>;

export const getLeaveTypes = () => api<LeaveType[]>("/api/leave/types");
export const getLeaveBalance = () => api<LeaveBalance>("/api/leave/balance");
export const getLeaveRequests = () => api<LeaveRequest[]>("/api/leave");
export type LeaveApplication = { leave_type_id: number | string; from_date: string; to_date: string; half_day: boolean; reason: string; supporting_document?: File | null };
export const applyForLeave = (input: LeaveApplication) => {
  if (input.supporting_document) {
    const form = new FormData();
    form.set("leave_type_id", String(input.leave_type_id));
    form.set("from_date", input.from_date);
    form.set("to_date", input.to_date);
    // PHP/Laravel commonly parses boolean form fields as 0/1; the string "false"
    // can be treated as a truthy, present value by application code.
    form.set("half_day", input.half_day ? "1" : "0");
    form.set("reason", input.reason);
    form.set("document", input.supporting_document);
    return api<LeaveRequest>("/api/leave", { method: "POST", body: form });
  }
  const { supporting_document: _file, ...payload } = input;
  return api<LeaveRequest>("/api/leave", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
};
export const cancelLeaveRequest = (id: number | string) =>
  api<LeaveRequest>(`/api/leave/${encodeURIComponent(String(id))}/cancel`, { method: "POST" });
