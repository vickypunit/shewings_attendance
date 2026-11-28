import { NextResponse } from "next/server";
import { laravel } from "@/lib/laravel";
import { failure, requireSession } from "@/lib/proxy";
import { adminApiFailureKind, validateAttendanceDateMode } from "@/lib/admin-access";

const datePattern = /^\d{4}-\d{2}-\d{2}$/;
const monthPattern = /^\d{4}-(0[1-9]|1[0-2])$/;

export async function GET(request: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  const query: Record<string, string> = {};
  for (const key of ["date", "from", "to"] as const) {
    const value = params.get(key);
    if (value) {
      if (!datePattern.test(value) || !Number.isFinite(Date.parse(`${value}T00:00:00Z`))) return invalid(key, "Date must use the YYYY-MM-DD format.");
      query[key] = value;
    }
  }
  const month = params.get("month");
  if (month) {
    if (!monthPattern.test(month)) return invalid("month", "Month must use the YYYY-MM format.");
    query.month = month;
  }
  const dateModeError = validateAttendanceDateMode(query);
  if (dateModeError) return invalid(query.date ? "date" : query.month ? "month" : "to", dateModeError);
  for (const key of ["employee_id", "intern_id"] as const) {
    const value = params.get(key);
    if (value) {
      if (!/^\d+$/.test(value)) return invalid(key, "ID must be a positive number.");
      query[key] = value;
    }
  }
  const department = params.get("department");
  if (department) query.department = department.slice(0, 255);
  const status = params.get("status");
  if (status) {
    if (!["present", "late", "absent", "on_leave"].includes(status)) return invalid("status", "Status is invalid.");
    query.status = status;
  }
  const type = params.get("type");
  if (type) {
    if (!["employee", "intern"].includes(type)) return invalid("type", "Type must be employee or intern.");
    query.type = type;
  }
  const hasExtra = params.get("has_extra");
  if (hasExtra) {
    if (hasExtra !== "1") return invalid("has_extra", "Extra hours filter must be 1.");
    query.has_extra = "1";
  }
  const perPage = params.get("per_page");
  if (perPage) {
    if (!/^\d+$/.test(perPage) || Number(perPage) < 1) return invalid("per_page", "per_page must be between 1 and 100.");
    query.per_page = String(Math.min(100, Number(perPage)));
  }
  const page = params.get("page");
  if (page) {
    if (!/^\d+$/.test(page) || Number(page) < 1) return invalid("page", "Page must be a positive number.");
    query.page = page;
  }
  const result = await laravel("/api/v1/attendance", { token: auth.session.token, query });
  if (!result.ok) {
    if (adminApiFailureKind(result.status) === "forbidden") return NextResponse.json({ ok: false, code: "forbidden", message: "You do not have permission to view attendance.", errors: (result.body as { errors?: unknown } | null)?.errors ?? null }, { status: 403 });
    return failure(result);
  }
  return NextResponse.json(result.body, { headers: { "Cache-Control": "no-store" } });
}

function invalid(field: string, message: string) {
  return NextResponse.json({ ok: false, code: "validation_error", message, errors: { [field]: [message] } }, { status: 422 });
}
