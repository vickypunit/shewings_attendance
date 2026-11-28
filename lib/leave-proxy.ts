import "server-only";
import { NextResponse } from "next/server";
import { clearSession, getSession } from "./session";
import { laravel, type LaravelResult } from "./laravel";
import { extractCode, extractMessage } from "./normalize";

export async function leaveRequest(
  endpoint: string | { employee: string; intern: string },
  options: { method?: "GET" | "POST"; query?: Record<string, string>; json?: unknown; form?: FormData } = {},
) {
  const session = await getSession();
  if (!session) {
    return NextResponse.json(
      { ok: false, message: "Please log in again.", code: "unauthenticated", data: null, errors: null },
      { status: 401 },
    );
  }

  const isIntern = /intern/i.test(session.user?.employeeType ?? "");
  const path = typeof endpoint === "string" ? endpoint : isIntern ? endpoint.intern : endpoint.employee;
  const result = await laravel(path, { ...options, token: session.token });
  if (!result.ok) return leaveFailure(result);

  const body = asObject(result.body);
  const data = body && "data" in body ? body.data : result.body;
  return NextResponse.json({
    ok: true,
    message: typeof body?.message === "string" ? body.message : null,
    code: typeof body?.code === "string" ? body.code : null,
    data,
    errors: body?.errors ?? null,
  }, { status: result.status || 200 });
}

async function leaveFailure(result: LaravelResult) {
  if (result.status === 401) await clearSession();
  const body = asObject(result.body);
  const code = extractCode(result.body) ?? (result.status === 403 ? "forbidden" : result.status === 401 ? "unauthenticated" : "rejected");
  const message = result.status >= 500 ? "The service is temporarily unavailable. Please try again." : extractMessage(result.body) ?? result.message ?? "The request could not be completed.";
  const status = [401, 403, 404, 409, 422, 429].includes(result.status) ? result.status : result.networkError ? 502 : result.status >= 500 ? 500 : 400;
  return NextResponse.json({ ok: false, message, code, data: null, errors: body?.errors ?? null }, { status });
}

function asObject(value: unknown): Record<string, any> | null {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? value as Record<string, any> : null;
}
