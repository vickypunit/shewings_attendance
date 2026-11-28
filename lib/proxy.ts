import "server-only";
import { NextResponse } from "next/server";
import { clearSession, getSession, type SessionData } from "./session";
import type { LaravelResult } from "./laravel";
import { extractCode } from "./normalize";

/** Resolves the session or returns a 401 response. */
export async function requireSession(): Promise<{ session: SessionData } | { response: NextResponse }> {
  const session = await getSession();
  if (!session) {
    return { response: NextResponse.json({ code: "unauthenticated", message: "Please log in again." }, { status: 401 }) };
  }
  return { session };
}

/** Maps a Laravel failure to a safe response; clears the session when the token is no longer valid. */
export async function failure(res: LaravelResult): Promise<NextResponse> {
  if (res.status === 401) {
    await clearSession();
    return NextResponse.json({ code: "unauthenticated", message: "Your session has expired. Please log in again." }, { status: 401 });
  }
  if (res.networkError) {
    return NextResponse.json({ code: "network", message: res.message ?? "Server unreachable." }, { status: 502 });
  }
  const status = res.networkError ? 502 : res.status >= 500 ? 500 : [403, 404, 409, 422, 429].includes(res.status) ? res.status : 400;
  const body = res.body && typeof res.body === "object" ? res.body as Record<string, unknown> : null;
  return NextResponse.json(
    { code: extractCode(res.body) ?? (res.status === 403 ? "forbidden" : "rejected"), message: res.status >= 500 ? "The service is temporarily unavailable. Please try again." : res.message ?? "The request could not be completed.", errors: body?.errors ?? null },
    { status }
  );
}
