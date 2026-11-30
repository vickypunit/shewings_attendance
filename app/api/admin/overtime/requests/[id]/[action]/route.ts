import { NextResponse } from "next/server";
import { laravel } from "@/lib/laravel";
import { failure, requireSession } from "@/lib/proxy";

export async function PATCH(request: Request, context: { params: Promise<{ id: string; action: string }> }) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const { id, action } = await context.params;
  if (!/^\d+$/.test(id) || !["approve", "reject"].includes(action)) {
    return NextResponse.json({ message: "Invalid extra-hours review request." }, { status: 400 });
  }
  let body: { review_note?: unknown } = {};
  try {
    body = await request.json();
  } catch {
    if (action === "reject") return NextResponse.json({ message: "A rejection note is required." }, { status: 422 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) body = {};
  const reviewNote = typeof body.review_note === "string" ? body.review_note.trim() : "";
  if (reviewNote.length > 1000 || (action === "reject" && !reviewNote)) {
    return NextResponse.json({ message: action === "reject" ? "A rejection note is required." : "Review note must be 1000 characters or fewer." }, { status: 422 });
  }
  const result = await laravel(`/api/v1/overtime/requests/${id}/${action}`, {
    method: "PATCH",
    token: auth.session.token,
    json: reviewNote ? { review_note: reviewNote } : {},
  });
  if (!result.ok) return failure(result);
  return NextResponse.json(result.body, { headers: { "Cache-Control": "no-store" } });
}
