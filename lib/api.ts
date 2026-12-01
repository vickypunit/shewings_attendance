export type ApiError = {
  code?: string;
  message: string;
  status: number;
  fields?: Record<string, string[]>;
};
export type ApiResult<T> = { ok: true; data: T; message?: string | null } | { ok: false; error: ApiError };

function configuredApiUrl(): string {
  return process.env.NEXT_PUBLIC_API_URL?.trim().replace(/\/+$/, "") ?? "";
}

/** Returns the Laravel installation root, retaining any local /public path prefix. */
export function apiBaseUrl(): string {
  return configuredApiUrl().replace(/\/api(?:\/v1)?$/i, "");
}

/** Builds a Laravel endpoint URL, using the same-origin rewrite when a browser needs it. */
export function apiUrl(path: string): string {
  const configuredUrl = configuredApiUrl();
  if (!configuredUrl) return "";

  const normalizedPath = `/${path.replace(/^\/+/, "")}`;
  const useProxy = typeof window !== "undefined" && (
    process.env.NEXT_PUBLIC_USE_PROXY === "true" ||
    (window.location.protocol === "https:" && new URL(configuredUrl).protocol !== "https:")
  );
  if (useProxy) {
    return `/api-proxy/${normalizedPath.replace(/^\/api\/?/i, "")}`;
  }

  return `${apiBaseUrl()}${normalizedPath}`;
}

/** Browser requests go through same-origin Next routes; Laravel tokens remain in the HttpOnly session. */
export async function api<T>(url: string, init?: RequestInit): Promise<ApiResult<T>> {
  try {
    const response = await fetch(url, { ...init, cache: "no-store" });
    let body: any = null;
    try { body = await response.json(); } catch { /* non-JSON response */ }
    if (response.ok) return { ok: true, data: (body?.data ?? body) as T, message: body?.message ?? null };
    if (response.status === 401 && typeof window !== "undefined") window.location.assign("/login?expired=1");
    const fields = body?.errors && typeof body.errors === "object" ? body.errors as Record<string, string[]> : undefined;
    const firstFieldError = fields ? Object.values(fields).flat().find((value) => typeof value === "string") : undefined;
    const message = response.status >= 500
      ? "The service is temporarily unavailable. Please try again."
      : firstFieldError ?? body?.message ?? "The request could not be completed.";
    return { ok: false, error: { code: body?.code, message, status: response.status, fields } };
  } catch {
    return { ok: false, error: { message: "Could not reach the service. Check your connection and try again.", status: 0 } };
  }
}
