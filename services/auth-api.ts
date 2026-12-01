export type ApiError = { code?: string; message: string; status: number };
const LOGIN_TIMEOUT_MS = 20_000;

async function readJson(res: Response) {
  try {
    return await res.json();
  } catch {
    return null;
  }
}

export async function login(identifier: string, password: string, rememberMe = true): Promise<{ ok: true; destination: string } | { ok: false; error: ApiError }> {
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId = window.setTimeout(() => {
    timedOut = true;
    controller.abort();
  }, LOGIN_TIMEOUT_MS);

  try {
    const res = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ identifier, password, rememberMe }),
      signal: controller.signal,
    });
    const body = await readJson(res);
    if (res.ok) return { ok: true, destination: body?.destination === "/admin/attendance" || body?.destination === "/admin" ? "/admin/attendance" : "/dashboard" };
    return { ok: false, error: { message: body?.message ?? "Login failed.", status: res.status } };
  } catch {
    return {
      ok: false,
      error: {
        message: timedOut ? "Sign-in timed out. Please check your connection and try again." : "Network error. Check your connection.",
        status: 0,
      },
    };
  } finally {
    window.clearTimeout(timeoutId);
  }
}

export async function logout(): Promise<void> {
  try {
    await fetch("/api/auth/logout", { method: "POST" });
  } catch {
    /* session cookie is cleared server-side on next request anyway */
  }
}
