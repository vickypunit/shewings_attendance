import { NextResponse } from "next/server";
import { config, ENDPOINTS, TOKEN_MAX_AGE_SECONDS } from "@/lib/config";
import { laravel } from "@/lib/laravel";
import { extractLogin, extractProfile } from "@/lib/normalize";
import { setSession } from "@/lib/session";
import { isSessionSecretConfigured } from "@/lib/session-crypto";
import { resolvePortalRole } from "@/lib/admin-access";

export async function POST(req: Request) {
  let phase = "parse_request";
  try {
    let input: { identifier?: unknown; password?: unknown; rememberMe?: unknown } = {};
    try {
      input = await req.json();
    } catch {
      return NextResponse.json({ message: "Invalid request." }, { status: 400 });
    }
    const identifier = typeof input.identifier === "string" ? input.identifier.trim() : "";
    const password = typeof input.password === "string" ? input.password : "";
    const rememberMe = input.rememberMe !== false;
    if (!identifier || !password) {
      return NextResponse.json({ message: "Please enter your login ID and password." }, { status: 422 });
    }

    if (!isSessionSecretConfigured()) {
      console.error("[auth/login] session configuration invalid", {
        phase: "session_configuration",
        sessionSecretConfigured: false,
      });
      return NextResponse.json(
        { message: "Sign-in is temporarily unavailable. Please contact support." },
        { status: 500 },
      );
    }

    // Laravel login takes email + password (optional "name" labels the token).
    const payload: Record<string, string> = { email: identifier, password };
    const device = config.loginDeviceName();
    if (device) payload.name = device;

    phase = "laravel_login";
    const res = await laravel(ENDPOINTS.login, { method: "POST", json: payload });

    if (!res.ok) {
      if (res.networkError || res.status >= 500) {
        console.error("[auth/login] Laravel login request failed", {
          phase,
          status: res.status,
          networkError: Boolean(res.networkError),
          apiBaseConfigured: Boolean(config.apiBase()),
        });
      }
      const status = res.networkError ? 502 : res.status >= 500 ? 500 : res.status === 422 || res.status === 401 || res.status === 403 || res.status === 429 ? res.status : 400;
      const fallback = res.status === 429 ? "Too many attempts. Please wait a moment and try again." : "Invalid login details.";
      return NextResponse.json({ message: res.status >= 500 ? "The service is temporarily unavailable. Please try again." : res.message ?? fallback }, { status });
    }

    const { token, expiresAt } = extractLogin(res.body);
    if (!token) {
      return NextResponse.json({ message: "Login succeeded but the server returned no token. Please contact HR/IT." }, { status: 502 });
    }

    // Load the profile now. If this login is not linked to an employee, do not keep the token.
    phase = "laravel_profile";
    const me = await laravel(ENDPOINTS.me, { token });
    let role: "employee" | "admin" | "dual" = "employee";
    let user = extractProfile(me.body);
    if (me.ok) {
      role = resolvePortalRole(user.isAdmin === true, user.hasLinkedProfile === true, config.allowDualPortal());
    } else if (me.status === 403) {
      phase = "laravel_admin_access";
      const access = await laravel("/api/v1/attendance", { token, query: { per_page: "1" } });
      if (access.ok) {
        role = "admin";
        user = { name: "Admin", employeeId: null, department: null, email: identifier, employeeType: "admin", designation: null, isAdmin: true, hasLinkedProfile: false };
      } else {
        await laravel(ENDPOINTS.logout, { method: "DELETE", token });
        return NextResponse.json({ message: access.status === 403 ? "This account does not have attendance viewing access." : "Could not verify admin access. Please try again." }, { status: access.networkError ? 502 : 403 });
      }
    } else {
      await laravel(ENDPOINTS.logout, { method: "DELETE", token });
      return NextResponse.json({ message: me.message ?? "Could not load your employee profile." }, { status: me.networkError ? 502 : 400 });
    }

    let maxAge = TOKEN_MAX_AGE_SECONDS;
    if (expiresAt) {
      const secs = Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000);
      if (Number.isFinite(secs) && secs > 0) maxAge = Math.min(secs, TOKEN_MAX_AGE_SECONDS);
    }

    phase = "write_session";
    await setSession({ token, user, role }, maxAge, rememberMe);
    return NextResponse.json({ ok: true, role, destination: role === "admin" ? "/admin/attendance" : "/dashboard" });
  } catch (error) {
    console.error("[auth/login] unexpected failure", {
      phase,
      errorName: error instanceof Error ? error.name : "UnknownError",
      apiBaseConfigured: Boolean(config.apiBase()),
      sessionSecretConfigured: isSessionSecretConfigured(),
    });
    return NextResponse.json(
      { message: "The service is temporarily unavailable. Please try again." },
      { status: 500 },
    );
  }
}
