import { NextResponse } from "next/server";
import { ENDPOINTS } from "@/lib/config";
import { leaveRequest } from "@/lib/leave-proxy";

export async function POST(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!id || id.includes("/") || id === "." || id === "..") {
    return NextResponse.json({ ok: false, message: "Invalid leave request.", code: "invalid_id", data: null, errors: null }, { status: 400 });
  }
  return leaveRequest({
    employee: `${ENDPOINTS.leave}/${encodeURIComponent(id)}/cancel`,
    intern: `${ENDPOINTS.internLeave}/${encodeURIComponent(id)}/cancel`,
  }, { method: "POST" });
}
