import "server-only";
import { config } from "./config";
import { extractMessage } from "./normalize";

export type LaravelResult = {
  ok: boolean;
  status: number;
  body: unknown;
  message: string | null;
  networkError?: boolean;
};

/** Single server-side gateway to the Laravel backend. The token never leaves the server. */
export async function laravel(
  path: string,
  opts: { method?: "GET" | "POST" | "PATCH" | "DELETE"; token?: string; json?: unknown; form?: FormData; query?: Record<string, string> } = {}
): Promise<LaravelResult> {
  const base = config.apiBase();
  if (!base) {
    console.error("[laravel] backend API configuration missing", { variable: "NEXT_PUBLIC_API_URL" });
    return { ok: false, status: 500, body: null, message: "Server is not configured (NEXT_PUBLIC_API_URL missing)." };
  }

  try {
    const url = new URL(config.apiUrl(path));
    for (const [k, v] of Object.entries(opts.query ?? {})) url.searchParams.set(k, v);

    const headers: Record<string, string> = { Accept: "application/json" };
    if (opts.token) headers.Authorization = `Bearer ${opts.token}`;
    if (opts.json !== undefined) headers["Content-Type"] = "application/json";

    const res = await fetch(url, {
      method: opts.method ?? "GET",
      headers,
      body: opts.form ?? (opts.json !== undefined ? JSON.stringify(opts.json) : undefined),
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    const text = await res.text();
    let body: unknown = null;
    try {
      body = text ? JSON.parse(text) : null;
    } catch {
      body = null;
    }
    return { ok: res.ok, status: res.status, body, message: extractMessage(body) };
  } catch (error) {
    const errorCode = typeof error === "object" && error !== null && "code" in error && typeof error.code === "string"
      ? error.code
      : undefined;
    console.error("[laravel] upstream request failed", {
      method: opts.method ?? "GET",
      errorName: error instanceof Error ? error.name : "UnknownError",
      errorCode,
    });
    return { ok: false, status: 502, body: null, message: "Could not reach the attendance server. Please try again.", networkError: true };
  }
}
