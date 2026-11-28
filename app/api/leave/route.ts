import { NextResponse } from "next/server";
import { ENDPOINTS } from "@/lib/config";
import { leaveRequest } from "@/lib/leave-proxy";

export async function GET(request: Request) {
  const search = new URL(request.url).searchParams;
  const query: Record<string, string> = {};
  const status = search.get("status");
  const month = search.get("month");
  if (status) query.status = status;
  if (month) {
    if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
      return NextResponse.json({ ok: false, message: "Invalid month.", code: "invalid_month", data: null, errors: null }, { status: 422 });
    }
    query.month = month;
  }
  return leaveRequest({ employee: ENDPOINTS.leave, intern: ENDPOINTS.internLeave }, { query });
}

export async function POST(request: Request) {
  if (request.headers.get("content-type")?.includes("multipart/form-data")) {
    let form: FormData;
    try { form = await request.formData(); } catch {
      return NextResponse.json({ ok: false, message: "Invalid request.", code: "invalid_request", data: null, errors: null }, { status: 400 });
    }
    return leaveRequest({ employee: ENDPOINTS.leave, intern: ENDPOINTS.internLeave }, { method: "POST", form });
  }
  let input: Record<string, unknown>;
  try {
    input = await request.json();
  } catch {
    return NextResponse.json({ ok: false, message: "Invalid request.", code: "invalid_request", data: null, errors: null }, { status: 400 });
  }
  const leaveTypeId = input.leave_type_id;
  const halfDay = input.half_day;
  const payload = {
    leave_type_id: typeof leaveTypeId === "number" || typeof leaveTypeId === "string" ? leaveTypeId : "",
    from_date: typeof input.from_date === "string" ? input.from_date : "",
    to_date: typeof input.to_date === "string" ? input.to_date : "",
    half_day: halfDay === true,
    reason: typeof input.reason === "string" ? input.reason.trim() : "",
  };
  return leaveRequest({ employee: ENDPOINTS.leave, intern: ENDPOINTS.internLeave }, { method: "POST", json: payload });
}
