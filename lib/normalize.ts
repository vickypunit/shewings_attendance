/**
 * Tolerant readers for Laravel JSON. They only READ fields that exist; they never invent values.
 * If a field is missing, it stays null and the UI hides it.
 * VERIFY the key lists below against the real WorkTrack-HRMS responses and trim them.
 */

type Obj = Record<string, unknown>;

const isObj = (v: unknown): v is Obj => typeof v === "object" && v !== null && !Array.isArray(v);

function pick(o: Obj | null | undefined, keys: string[]): unknown {
  if (!o) return null;
  for (const k of keys) {
    const v = o[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return null;
}

function asText(v: unknown): string | null {
  if (v === null || v === undefined) return null;
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (isObj(v)) {
    const n = pick(v, ["name", "title", "label"]);
    return typeof n === "string" ? n : null;
  }
  return null;
}

// ---------------- user ----------------

export type EmployeeUser = {
  name: string | null;
  employeeId: string | null;
  department: string | null;
  email: string | null;
  employeeType: string | null;
  designation: string | null;
  isAdmin?: boolean;
  hasLinkedProfile?: boolean;
};

export function normalizeUser(raw: unknown): EmployeeUser {
  const o = isObj(raw) ? raw : {};
  const profileType = asText(pick(o, ["profile_type"]));
  const hasLinkedProfile = profileType !== null
    ? profileType === "employee" || profileType === "intern"
    : !!pick(o, ["employee_id", "employee_code", "intern_id", "intern_code"]);
  return {
    name: asText(pick(o, ["name", "full_name", "employee_name"])),
    employeeId: asText(pick(o, ["employee_code", "emp_code", "employee_id", "emp_id", "staff_id"])),
    department: asText(pick(o, ["department", "department_name"])),
    email: asText(pick(o, ["email"])),
    employeeType: asText(pick(o, ["employee_type", "type", "user_type", "role"])),
    designation: asText(pick(o, ["designation", "position", "job_title"])),
    isAdmin: typeof o.is_admin === "boolean" ? o.is_admin : undefined,
    hasLinkedProfile,
  };
}

/** GET /auth/me returns { ok, data: {...profile} }. */
export function extractProfile(body: unknown): EmployeeUser {
  const root = isObj(body) ? body : {};
  return normalizeUser(isObj(root.data) ? root.data : root);
}

export function extractLogin(body: unknown): { token: string | null; user: EmployeeUser; expiresAt: string | null } {
  const root = isObj(body) ? body : {};
  const data = isObj(root.data) ? root.data : {};
  const tokenRaw =
    pick(root, ["token", "access_token", "plain_text_token"]) ?? pick(data, ["token", "access_token", "plain_text_token"]);
  const userRaw =
    pick(root, ["user", "employee"]) ?? pick(data, ["user", "employee"]) ?? (isObj(root.data) && !("token" in data) ? data : null);
  const expires = pick(root, ["expires_at", "expiresAt"]) ?? pick(data, ["expires_at", "expiresAt"]);
  return {
    token: typeof tokenRaw === "string" ? tokenRaw : null,
    user: normalizeUser(userRaw),
    expiresAt: typeof expires === "string" ? expires : null,
  };
}

// ---------------- attendance ----------------

export type AttendanceRecord = {
  date: string | null; // YYYY-MM-DD when derivable
  checkIn: string | null; // raw value from backend
  checkOut: string | null;
  status: string | null;
  workingHours: string | null;
  lateMinutes: number | null;
  earlyLeaveMinutes: number | null;
  shift: { name: string; start: string; end: string; halfSplit: string } | null;
  workedMinutes: number | null;
  extraMinutes: number | null;
  overtimeStatus: string | null;
  overtimeEligibleMinutes: number | null;
  shortMinutes: number | null;
  dayPart: string | null;
  isWeeklyOffWork: boolean;
  extraDayCredit: { units: number; status: string } | null;
  evidence: { checkIn: AttendanceEvidence | null; checkOut: AttendanceEvidence | null };
};

export type AttendanceEvidence = { photoUrl: string | null; latitude: number | null; longitude: number | null; accuracy: number | null; capturedAt: string | null };

function toNumber(v: unknown): number | null {
  const n = typeof v === "number" ? v : typeof v === "string" && v.trim() !== "" ? Number(v) : NaN;
  return Number.isFinite(n) ? n : null;
}

/** 8.47 (decimal hours) -> "8h 28m". Text such as "8h 28m" is kept as is. */
export function formatHours(v: unknown): string {
  const n = toNumber(v);
  if (n === null) return String(v);
  const total = Math.round(n * 60);
  return `${Math.floor(total / 60)}h ${String(total % 60).padStart(2, "0")}m`;
}

export function formatMinutes(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "—";
  const minutes = Math.max(0, Math.floor(value));
  const hours = Math.floor(minutes / 60);
  const remainder = minutes % 60;
  return hours ? `${hours}h${remainder ? ` ${remainder}m` : ""}` : `${remainder}m`;
}

export type AttendancePolicy = {
  workdayStart: string | null;
  checkinOpensAt: string | null;
  onTimeUntil: string | null;
  workdayEnd: string | null;
  lateGraceMinutes: number | null;
  weeklyOffDays: unknown[];
  holidays: unknown[];
};

export type ServerTime = {
  serverTime: string;
  timezone: string;
};

export function extractAttendancePolicy(body: unknown): AttendancePolicy {
  const root = isObj(body) ? body : {};
  const data = isObj(root.data) ? root.data : root;
  return {
    workdayStart: asText(pick(data, ["workday_start", "workdayStart"])),
    checkinOpensAt: asText(pick(data, ["checkin_opens_at", "checkinOpensAt"])),
    onTimeUntil: asText(pick(data, ["on_time_until", "onTimeUntil"])),
    workdayEnd: asText(pick(data, ["workday_end", "workdayEnd"])),
    lateGraceMinutes: toNumber(pick(data, ["late_grace_minutes", "lateGraceMinutes"])),
    weeklyOffDays: Array.isArray(data.weekly_off_days) ? data.weekly_off_days : [],
    holidays: Array.isArray(data.holidays) ? data.holidays : [],
  };
}

export function extractServerTime(body: unknown): ServerTime | null {
  const root = isObj(body) ? body : {};
  const data = isObj(root.data) ? root.data : root;
  const serverTime = asText(pick(data, ["server_time", "serverTime"]));
  const timezone = asText(pick(data, ["timezone"]));
  if (!serverTime || !timezone || !Number.isFinite(Date.parse(serverTime))) return null;
  return { serverTime, timezone };
}

export type AttendanceSummary = {
  present: number;
  absent: number;
  late: number;
  earlyLeave: number;
  halfDay: number;
  leave: number;
  holidays: number;
  weekOffs: number;
  totalWorkingHours: string;
};

export function extractSummary(body: unknown): AttendanceSummary {
  const root = isObj(body) ? body : {};
  const d = isObj(root.data) ? root.data : root;
  const n = (...keys: string[]) => toNumber(pick(d, keys)) ?? 0;
  return {
    present: n("present"),
    absent: n("absent"),
    late: n("late", "late_count"),
    earlyLeave: n("early_leave", "early_leave_count", "early_leaves"),
    halfDay: n("half_day"),
    leave: n("leave"),
    holidays: n("holidays"),
    weekOffs: n("week_offs"),
    totalWorkingHours: formatHours(n("total_working_hours")),
  };
}

export function extractCode(body: unknown): string | null {
  return isObj(body) && typeof body.code === "string" ? body.code : null;
}

export function normalizeRecord(raw: unknown): AttendanceRecord {
  const o = isObj(raw) ? raw : {};
  const normalizeEvidence = (value: unknown): AttendanceEvidence | null => {
    if (!isObj(value)) return null;
    return {
      photoUrl: asText(pick(value, ["photo_url", "photoUrl"])),
      latitude: toNumber(pick(value, ["latitude"])),
      longitude: toNumber(pick(value, ["longitude"])),
      accuracy: toNumber(pick(value, ["location_accuracy_m", "accuracy"])),
      capturedAt: asText(pick(value, ["captured_at", "capturedAt"])),
    };
  };
  const evidence = isObj(o.evidence) ? o.evidence : {};
  const dateRaw = asText(pick(o, ["date", "attendance_date", "work_date", "day"]));
  const hours = pick(o, ["working_hours", "total_hours", "work_hours", "hours_worked", "total_working_hours"]);
  return {
    date: dateRaw ? dateRaw.slice(0, 10) : null,
    checkIn: asText(pick(o, ["check_in", "check_in_time", "clock_in", "in_time", "checkin"])),
    checkOut: asText(pick(o, ["check_out", "check_out_time", "clock_out", "out_time", "checkout"])),
    status: asText(pick(o, ["status", "attendance_status"])),
    workingHours: hours === null ? null : formatHours(hours),
    lateMinutes: toNumber(pick(o, ["late_minutes", "late_by_minutes"])),
    earlyLeaveMinutes: toNumber(pick(o, ["early_leave_minutes", "early_leave_by_minutes"])),
    shift: isObj(o.shift) && typeof o.shift.name === "string"
      ? { name: o.shift.name, start: asText(o.shift.start) ?? "", end: asText(o.shift.end) ?? "", halfSplit: asText(o.shift.half_split) ?? "" }
      : null,
    workedMinutes: toNumber(pick(o, ["worked_minutes"])),
    extraMinutes: toNumber(pick(o, ["extra_minutes"])),
    overtimeStatus: asText(pick(o, ["overtime_status", "extra_status", "overtime_approval_status"])),
    overtimeEligibleMinutes: toNumber(pick(o, ["overtime_eligible_minutes", "eligible_overtime_minutes", "pending_overtime_minutes"])),
    shortMinutes: toNumber(pick(o, ["short_minutes"])),
    dayPart: asText(pick(o, ["day_part"])),
    isWeeklyOffWork: o.is_weekly_off_work === true || o.is_weekly_off_work === 1,
    extraDayCredit: isObj(o.extra_day_credit) && toNumber(o.extra_day_credit.units) !== null && typeof o.extra_day_credit.status === "string"
      ? { units: toNumber(o.extra_day_credit.units) ?? 0, status: o.extra_day_credit.status }
      : null,
    evidence: {
      checkIn: normalizeEvidence(pick(evidence, ["check_in", "checkIn"])),
      checkOut: normalizeEvidence(pick(evidence, ["check_out", "checkOut"])),
    },
  };
}

export function extractRecords(body: unknown): AttendanceRecord[] {
  let list: unknown = null;
  if (Array.isArray(body)) list = body;
  else if (isObj(body)) {
    const d = body.data;
    if (isObj(d) && isObj(d.record)) list = [d.record];
    else if (Array.isArray(d)) list = d;
    else if (isObj(d) && Array.isArray(d.data)) list = d.data;
    else if (Array.isArray(body.records)) list = body.records;
    else if (Array.isArray(body.attendance)) list = body.attendance;
    else if (isObj(d) && Array.isArray(d.records)) list = d.records;
  }
  if (!Array.isArray(list)) return [];
  return list.map(normalizeRecord).sort((a, b) => (b.date ?? "").localeCompare(a.date ?? ""));
}

export function extractMessage(body: unknown): string | null {
  if (!isObj(body)) return null;
  const m = body.message ?? body.error;
  if (typeof m === "string") return m;
  if (isObj(body.errors)) {
    const first = Object.values(body.errors)[0];
    if (Array.isArray(first) && typeof first[0] === "string") return first[0];
    if (typeof first === "string") return first;
  }
  return null;
}
