import { NextResponse } from "next/server";
import { ENDPOINTS } from "@/lib/config";
import { laravel } from "@/lib/laravel";
import { failure, requireSession } from "@/lib/proxy";

export async function GET() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const result = await laravel(ENDPOINTS.me, { token: auth.session.token });
  if (!result.ok) return failure(result);
  return NextResponse.json(result.body, { headers: { "Cache-Control": "no-store" } });
}
