"use client";

export type ApiError = {
  code?: string;
  message: string;
  status: number;
  fields?: Record<string, string[]>;
};
export type ApiResult<T> = { ok: true; data: T; message?: string | null } | { ok: false; error: ApiError };

/** Browser requests go through same-origin Next routes; Laravel tokens remain in the HttpOnly session. */
export async function api<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, { ...init, cache: "no-store" });
    let body: any = null;
    try { body = await response.json(); } catch { /* non-JSON response */ }
    if (response.ok) return { ok: true, data: (body?.data ?? body) as T, message: body?.message ?? null };
    if (response.status === 401 && typeof window !== "undefined") window.location.assign("/login?expired=1");
    const fields = body?.errors && typeof body.errors === "object" ? body.errors as Record<string, string[]> : undefined;
    const message = response.status >= 500
      ? "The service is temporarily unavailable. Please try again."
      : body?.message ?? "The request could not be completed.";
    return { ok: false, error: { code: body?.code, message, status: response.status, fields } };
  } catch {
    return { ok: false, error: { message: "Could not reach the service. Check your connection and try again.", status: 0 } };
  }
}
