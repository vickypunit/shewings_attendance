export type PortalRole = "employee" | "admin" | "dual";

export function resolvePortalRole(isAdmin: boolean, hasEmployeeProfile: boolean, allowDualPortal: boolean): PortalRole {
  if (!isAdmin) return "employee";
  return allowDualPortal && hasEmployeeProfile ? "dual" : "admin";
}

export function canViewAdmin(role: PortalRole | undefined | null): boolean {
  return role === "admin" || role === "dual";
}

export function employeePortalRedirect(role: PortalRole | undefined | null, allowDualPortal = false): string | null {
  return role === "admin" || (role === "dual" && !allowDualPortal) ? "/admin/attendance" : null;
}

export function adminPortalRedirect(role: PortalRole | undefined | null): string | null {
  return canViewAdmin(role) ? null : "/dashboard";
}

export function adminApiFailureKind(status: number): "session-expired" | "forbidden" | "upstream-error" {
  if (status === 401) return "session-expired";
  if (status === 403) return "forbidden";
  return "upstream-error";
}

export function validateAttendanceDateMode(filters: { date?: string; month?: string; from?: string; to?: string }): string | null {
  if (filters.date && (filters.month || filters.from || filters.to)) return "Use date by itself, or use month/from/to.";
  if (filters.month && (filters.from || filters.to)) return "Use month by itself, or use from/to.";
  if (filters.from && filters.to && filters.to < filters.from) return "To date must be on or after from date.";
  return null;
}
