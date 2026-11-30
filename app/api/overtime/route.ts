import { NextResponse } from "next/server";
import { laravel } from "@/lib/laravel";
import { failure, requireSession } from "@/lib/proxy";

export async function GET() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const result = await laravel("/api/v1/my-overtime-requests", { token: auth.session.token });
  if (!result.ok) return failure(result);
  return NextResponse.json(result.body, { headers: { "Cache-Control": "no-store" } });
}

export async function POST(request: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  let body: { hours?: unknown; reason?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid extra-hours request." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ message: "Invalid extra-hours request." }, { status: 400 });
  }
  const hours = typeof body.hours === "number" ? body.hours : typeof body.hours === "string" ? Number(body.hours) : NaN;
  const reason = typeof body.reason === "string" ? body.reason.trim() : "";
  if (!Number.isFinite(hours) || hours <= 0 || hours > 1000 || !reason || reason.length > 1000) {
    return NextResponse.json({ message: "Enter valid hours and a reason of up to 1000 characters." }, { status: 422 });
  }
  const result = await laravel("/api/v1/my-overtime-requests", {
    method: "POST",
    token: auth.session.token,
    json: { hours, reason },
  });
  if (!result.ok) return failure(result);
  return NextResponse.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
}
