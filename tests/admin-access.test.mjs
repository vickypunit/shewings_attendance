import test from "node:test";
import assert from "node:assert/strict";
import { adminApiFailureKind, adminPortalRedirect, canViewAdmin, employeePortalRedirect, resolvePortalRole, validateAttendanceDateMode } from "../lib/admin-access.ts";
import { formatDate, formatTime } from "../lib/date-format.ts";
import { carryForwardHint, leaveUnitLabel, splitEmployeeBalances } from "../lib/leave-balance.ts";
import { formatMinutes, normalizeRecord } from "../lib/normalize.ts";
import { extraDayDateError } from "../lib/extra-day.ts";

test("admin page role gate permits admin and dual roles only", () => {
  assert.equal(canViewAdmin("admin"), true);
  assert.equal(canViewAdmin("dual"), true);
  assert.equal(canViewAdmin("employee"), false);
  assert.equal(canViewAdmin(null), false);
  assert.equal(employeePortalRedirect("admin"), "/admin/attendance");
  assert.equal(employeePortalRedirect("dual", false), "/admin/attendance");
  assert.equal(employeePortalRedirect("dual", true), null);
  assert.equal(employeePortalRedirect("employee"), null);
  assert.equal(adminPortalRedirect("employee"), "/dashboard");
  assert.equal(adminPortalRedirect("dual"), null);
  assert.equal(adminPortalRedirect("admin"), null);
});

test("is_admin and dual portal flag resolve admin, employee, intern, and dual roles", () => {
  const cases = [
    ["admin, flag false", true, false, false, "admin"],
    ["linked admin, flag false", true, true, false, "admin"],
    ["linked admin, flag true", true, true, true, "dual"],
    ["unlinked admin, flag true", true, false, true, "admin"],
    ["employee", false, true, false, "employee"],
    ["intern", false, false, false, "employee"],
    ["employee when flag true", false, true, true, "employee"],
    ["intern when flag true", false, false, true, "employee"],
  ];
  for (const [label, isAdmin, hasProfile, allowDual, expected] of cases) {
    assert.equal(resolvePortalRole(isAdmin, hasProfile, allowDual), expected, label);
  }
});

test("admin proxy distinguishes expired sessions and Laravel permission denial", () => {
  assert.equal(adminApiFailureKind(401), "session-expired");
  assert.equal(adminApiFailureKind(403), "forbidden");
  assert.equal(adminApiFailureKind(502), "upstream-error");
});

test("attendance filter date modes reject conflicting date, month, and range values", () => {
  assert.notEqual(validateAttendanceDateMode({ date: "2026-11-27", month: "2026-11" }), null);
  assert.notEqual(validateAttendanceDateMode({ month: "2026-11", from: "2026-11-01" }), null);
  assert.notEqual(validateAttendanceDateMode({ from: "2026-11-20", to: "2026-11-19" }), null);
  assert.equal(validateAttendanceDateMode({ from: "2026-11-01", to: "2026-11-27" }), null);
});

test("formatDate preserves the ISO calendar day and handles null or invalid values", () => {
  assert.equal(formatDate("2026-11-27T00:00:00.000000Z"), "27 Nov 2026");
  assert.equal(formatDate(null), "—");
  assert.equal(formatDate("not-a-date"), "—");
  assert.equal(formatDate("2026-02-30"), "—");
});

test("formatTime strips seconds without changing the supplied hour and minute", () => {
  assert.equal(formatTime("09:42:37"), "09:42");
  assert.equal(formatTime("2026-11-27T09:42:37.000000Z"), "09:42");
  assert.equal(formatTime(null), "—");
});

test("employee leave balances split paid/unpaid and expose half-day and carry-forward labels", () => {
  const entries = [
    { code: "PAID_FULL", name: "Paid Leave", is_paid: true, unit: "day", allotted: 10, used: 2, pending: 1, available: 7, carry_forward: 3 },
    { code: "PAID_HALF", name: "Half-Day Leave", is_paid: true, unit: "half_day", allotted: 4, used: 1, pending: 0, available: 3, carry_forward: 0 },
    { code: "EXTRA_DAY", name: "Extra Day Leave", is_paid: true, unit: "day", allotted: 2, used: 0.5, pending: 0.5, available: 1, carry_forward: 0 },
    { code: "LWP", name: "Leave Without Pay", is_paid: false, unit: "day", allotted: 0, used: 0, pending: 1, available: 0, carry_forward: 0 },
  ];
  const split = splitEmployeeBalances(entries);
  assert.deepEqual(split.paid.map((item) => item.code), ["PAID_FULL", "PAID_HALF", "EXTRA_DAY"]);
  assert.deepEqual(split.unpaid.map((item) => item.code), ["LWP"]);
  assert.equal(leaveUnitLabel(split.paid[1].unit), "half-days");
  assert.equal(carryForwardHint(split.paid[0].carry_forward), "3 carried forward from last year");
  assert.equal(carryForwardHint(0), null);
});

test("minutes formatter uses compact hour and minute labels and tolerates missing data", () => {
  assert.equal(formatMinutes(75), "1h 15m");
  assert.equal(formatMinutes(45), "45m");
  assert.equal(formatMinutes(0), "0m");
  assert.equal(formatMinutes(null), "—");
});

test("attendance normalization maps Extra Day fields and keeps missing fields safe", () => {
  const record = normalizeRecord({ worked_minutes: 75, extra_minutes: 45, short_minutes: null, day_part: "first_half", is_weekly_off_work: true, extra_day_credit: { units: 0.5, status: "pending" } });
  assert.equal(record.workedMinutes, 75);
  assert.equal(record.extraMinutes, 45);
  assert.equal(record.shortMinutes, null);
  assert.equal(record.dayPart, "first_half");
  assert.equal(record.isWeeklyOffWork, true);
  assert.deepEqual(record.extraDayCredit, { units: 0.5, status: "pending" });
  assert.equal(normalizeRecord({}).extraMinutes, null);
  assert.equal(normalizeRecord({}).extraDayCredit, null);
});

test("Extra Day date validation rejects weekends, weekly offs, and holidays", () => {
  const policy = { weekly_off_days: ["Friday"], holidays: [{ date: "2026-11-26" }] };
  assert.equal(extraDayDateError("2026-11-28", policy), "Extra Day Leave is available only on weekdays.");
  assert.equal(extraDayDateError("2026-11-27", policy), "Extra Day Leave is unavailable on a weekly day off.");
  assert.equal(extraDayDateError("2026-11-26", policy), "Extra Day Leave is unavailable on a holiday.");
  assert.equal(extraDayDateError("2026-11-25", policy), null);
});
