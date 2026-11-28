import { NextResponse } from "next/server";
import { ENDPOINTS } from "@/lib/config";
import { laravel } from "@/lib/laravel";
import { extractServerTime } from "@/lib/normalize";
import { failure, requireSession } from "@/lib/proxy";

export async function GET() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;

  const res = await laravel(ENDPOINTS.time, { token: auth.session.token });
  if (!res.ok) return failure(res);

  const time = extractServerTime(res.body);
  if (!time) {
    return NextResponse.json(
      { code: "invalid_server_time", message: "The attendance server returned an invalid time response." },
      { status: 502 }
    );
  }
  return NextResponse.json(time);
}
