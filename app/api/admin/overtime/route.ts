import { NextResponse } from "next/server";
import { laravel } from "@/lib/laravel";
import { failure, requireSession } from "@/lib/proxy";

const statuses = ["pending", "approved", "rejected", "all"];

export async function GET(request: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  const status = params.get("status") || "pending";
  if (!statuses.includes(status)) return NextResponse.json({ message: "Invalid status filter." }, { status: 422 });
  const query: Record<string, string> = { status };
  for (const key of ["requests_page", "credits_page"] as const) {
    const page = params.get(key) || "1";
    if (!/^\d+$/.test(page) || Number(page) < 1) {
      return NextResponse.json({ message: "Page must be a positive number." }, { status: 422 });
    }
    query[key] = page;
  }
  const result = await laravel("/api/v1/overtime", { token: auth.session.token, query });
  if (!result.ok) return failure(result);
  return NextResponse.json(result.body, { headers: { "Cache-Control": "no-store" } });
}
