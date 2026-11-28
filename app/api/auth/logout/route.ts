import { NextResponse } from "next/server";
import { ENDPOINTS } from "@/lib/config";
import { laravel } from "@/lib/laravel";
import { clearSession, getSession } from "@/lib/session";

export async function POST() {
  const session = await getSession();
  if (session) {
    // Best effort: revoke the token on Laravel. Local session is cleared regardless.
    await laravel(ENDPOINTS.logout, { method: "DELETE", token: session.token });
  }
  await clearSession();
  return NextResponse.json({ ok: true });
}
