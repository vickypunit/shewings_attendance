import { NextResponse } from "next/server";
import { config, ENDPOINTS } from "@/lib/config";
import { laravel } from "@/lib/laravel";
import { extractRecords } from "@/lib/normalize";
import { failure, requireSession } from "@/lib/proxy";
import { todayIn } from "@/lib/utils";

export async function GET(request: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;

  // The employee is identified by the token only. No employee id is ever read from the browser.
  const month = new URL(request.url).searchParams.get("month") ?? "";
  if (month && !/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return NextResponse.json({ code: "invalid_month", message: "Invalid month." }, { status: 422 });
  }
  const res = await laravel(ENDPOINTS.myAttendance, { token: auth.session.token, query: month ? { month } : undefined });
  if (!res.ok) return failure(res);

  const tz = config.timezone();
  const records = extractRecords(res.body);
  const today = todayIn(tz);
  return NextResponse.json({
    today,
    timezone: tz,
    todayRecord: records.find((r) => r.date === today) ?? null,
    records,
  });
}
