import type { AttendancePolicy, AttendanceRecord, AttendanceSummary, ServerTime } from "@/lib/normalize";
import { api } from "@/lib/api";

/** Browser-side client. It only talks to this portal's own /api routes (the Laravel token stays on the server). */
export const IS_DEMO = false;

export type MyAttendance = { today: string; timezone: string; todayRecord: AttendanceRecord | null; records: AttendanceRecord[] };
type Result<T> = Awaited<ReturnType<typeof api<T>>>;

const attendanceErrorMessages: Record<string, string> = {
  checkin_not_open: "Check-in is not open yet. Please try again when check-in opens.",
  already_checked_in: "You have already checked in today.",
  not_checked_in: "Please check in before checking out.",
  already_checked_out: "You have already checked out today.",
  holiday: "Attendance cannot be marked on a holiday.",
  week_off: "Attendance cannot be marked on a weekly day off.",
  on_leave: "You are on leave and cannot mark attendance.",
};

function withAttendanceMessage<T>(result: Result<T>): Result<T> {
  if (result.ok) return result;
  const message = result.error.code ? attendanceErrorMessages[result.error.code] : undefined;
  return message ? { ...result, error: { ...result.error, message } } : result;
}

export const getMyAttendance = (month?: string) => api<MyAttendance>(`/api/attendance/me${month ? `?month=${encodeURIComponent(month)}` : ""}`);
export const getAttendancePolicy = () => api<AttendancePolicy>("/api/attendance/policy");
export const getServerTime = () => api<ServerTime>("/api/time");
export const getSummary = (month: string) => api<AttendanceSummary>(`/api/attendance/summary?month=${encodeURIComponent(month)}`);
export const checkIn = async (form: FormData) => withAttendanceMessage(await api<{ ok: true; message: string }>("/api/attendance/check-in", { method: "POST", body: form }));
export const checkOut = async (form: FormData) => withAttendanceMessage(await api<{ ok: true; message: string }>("/api/attendance/check-out", { method: "POST", body: form }));
