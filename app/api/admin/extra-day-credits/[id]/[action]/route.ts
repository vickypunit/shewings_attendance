import { NextResponse } from "next/server";
import { laravel } from "@/lib/laravel";
import { failure, requireSession } from "@/lib/proxy";

export async function POST(request: Request, context: { params: Promise<{ id: string; action: string }> }) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { id, action } = await context.params;
  if (!/^\d+$/.test(id) || !["approve", "reject"].includes(action)) {
    return NextResponse.json({ message: "Invalid Extra Day review request." }, { status: 400 });
  }
  let body: { remarks?: unknown } = {};
  try { body = await request.json(); } catch { /* approve may have an empty body */ }
  const remarks = typeof body.remarks === "string" ? body.remarks.trim() : "";
  if (action === "reject" && !remarks) return NextResponse.json({ message: "A rejection remark is required." }, { status: 422 });
  const result = await laravel(`/api/v1/extra-day-credits/${id}/${action}`, {
    method: "POST", token: auth.session.token, json: { ...(remarks ? { remarks } : {}) },
  });
  if (!result.ok) return failure(result);
  return NextResponse.json(result.body, { headers: { "Cache-Control": "no-store" } });
}
