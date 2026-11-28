import { NextResponse } from "next/server";
import { ENDPOINTS } from "@/lib/config";
import { laravel } from "@/lib/laravel";
import { extractAttendancePolicy } from "@/lib/normalize";
import { failure, requireSession } from "@/lib/proxy";

export async function GET() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const res = await laravel(ENDPOINTS.policy, { token: auth.session.token });
  if (!res.ok) return failure(res);
  return NextResponse.json(extractAttendancePolicy(res.body));
}
