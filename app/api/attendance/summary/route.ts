import { NextResponse } from "next/server";
import { ENDPOINTS } from "@/lib/config";
import { laravel } from "@/lib/laravel";
import { extractSummary } from "@/lib/normalize";
import { failure, requireSession } from "@/lib/proxy";

export async function GET(req: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;

  const month = new URL(req.url).searchParams.get("month") ?? "";
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month)) {
    return NextResponse.json({ code: "invalid_month", message: "Invalid month." }, { status: 422 });
  }
  const res = await laravel(ENDPOINTS.summary, { token: auth.session.token, query: { month } });
  if (!res.ok) return failure(res);
  return NextResponse.json(extractSummary(res.body));
}
