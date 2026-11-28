import "server-only";
import { NextResponse } from "next/server";
import { ENDPOINTS } from "./config";
import { laravel } from "./laravel";
import { failure, requireSession } from "./proxy";

/**
 * Check-in / check-out. No body is sent: Laravel identifies the employee from the token
 * and takes the time from its own server clock.
 */
export async function recordAttendance(kind: "in" | "out") {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;

  const res = await laravel(kind === "in" ? ENDPOINTS.checkIn : ENDPOINTS.checkOut, { method: "POST", token: auth.session.token });
  if (!res.ok) return failure(res);

  return NextResponse.json({
    ok: true,
    message: res.message ?? (kind === "in" ? "Checked in successfully." : "Checked out successfully."),
  });
}
