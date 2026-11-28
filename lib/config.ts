/**
 * Server-only configuration. Everything that depends on the Laravel API contract lives here.
 * NEXT_PUBLIC_API_BASE_URL accepts either the Laravel host or the full /api/v1 URL.
 */

function env(name: string, fallback = ""): string {
  const v = process.env[name];
  return v === undefined || v === "" ? fallback : v;
}

export const config = {
  apiBase: () => env("NEXT_PUBLIC_API_BASE_URL").replace(/\/+$/, "").replace(/\/api\/v1$/, ""),
  timezone: () => env("APP_TIMEZONE", "Asia/Kolkata"),
  cookieSecure: () => env("COOKIE_SECURE", "true") !== "false",
  loginDeviceName: () => process.env.LOGIN_DEVICE_NAME ?? "shewings-attendance-portal",
  allowDualPortal: () => process.env.NEXT_PUBLIC_ALLOW_DUAL_PORTAL === "true",
};

export const ENDPOINTS = {
  login: "/api/v1/auth/token",
  logout: "/api/v1/auth/token",
  me: "/api/v1/auth/me",
  myAttendance: "/api/v1/attendance/me",
  checkIn: "/api/v1/employee/attendance/check-in",
  checkOut: "/api/v1/employee/attendance/check-out",
  summary: "/api/v1/employee/attendance/summary",
  policy: "/api/v1/employee/attendance/policy",
  leaveTypes: "/api/v1/employee/leave/types",
  internLeaveTypes: "/api/v1/intern/leave/types",
  leaveBalance: "/api/v1/employee/leave/balance",
  internLeaveBalance: "/api/v1/intern/leave/balance",
  leave: "/api/v1/employee/leave",
  internLeave: "/api/v1/intern/leave",
  time: "/api/v1/time",
} as const;

export const SESSION_COOKIE = "sw_session";
export const TOKEN_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // Laravel tokens expire after 30 days
