// DEV/TEST ONLY. Stand-in for the Laravel API, following the documented Phase-1 contract. Never deploy.
// Usage: node scripts/mock-laravel.mjs  (listens on :9999)
import http from "node:http";

const tokens = new Set();
const rec = { date: null, check_in: null, check_out: null };
const today = () => new Date().toISOString().slice(0, 10);
const send = (res, code, body) => { res.writeHead(code, { "Content-Type": "application/json" }); res.end(JSON.stringify(body)); };
const ok = (res, code, message, data = null) => send(res, 200, { ok: true, message, code, data, errors: {} });
const err = (res, status, code, message) => send(res, status, { ok: false, message, code, data: null, errors: {} });

http.createServer((req, res) => {
  let raw = ""; req.on("data", (c) => (raw += c));
  req.on("end", () => {
    const body = raw ? JSON.parse(raw) : {};
    const auth = (req.headers.authorization || "").replace("Bearer ", "");
    const url = new URL(req.url, "http://x");
    console.log(req.method, url.pathname, body.action ?? "");
    if (url.pathname === "/api/v1/auth/token" && req.method === "POST") {
      if (body.email === "test@shewings.com" && body.password === "secret123") {
        const t = "tok_" + Math.random().toString(36).slice(2); tokens.add(t);
        return send(res, 200, { token: t, token_type: "Bearer", expires_at: new Date(Date.now() + 30 * 864e5).toISOString() });
      }
      return send(res, 422, { message: "These credentials do not match our records." });
    }
    if (url.pathname === "/api/v1/auth/token" && req.method === "DELETE") { tokens.delete(auth); return send(res, 200, { message: "Token revoked" }); }
    if (!tokens.has(auth)) return send(res, 401, { message: "Unauthenticated." });

    if (url.pathname === "/api/v1/auth/me")
      return ok(res, 200, "Profile loaded.", { name: "Asha Kumar", email: "test@shewings.com", employee_id: 12, employee_code: "EMP-000012", department: "Operations", designation: "Associate", employee_type: "executive", shift_policy: { workday_start: "09:00", late_grace_minutes: 10 }, photo_url: null });
    if (url.pathname === "/api/v1/attendance/me")
      return send(res, 200, { data: rec.date ? [{ attendance_date: rec.date, check_in: rec.check_in, check_out: rec.check_out, status: "present", late_minutes: 12, working_hours: rec.check_out ? 0.01 : null }] : [] });
    if (url.pathname === "/api/v1/employee/attendance/check-in") {
      if (rec.date === today()) return err(res, 409, "already_checked_in", "A check-in is already recorded for today.");
      Object.assign(rec, { date: today(), check_in: new Date().toTimeString().slice(0, 5), check_out: null });
      return ok(res, 200, "Check-in recorded.", { record: rec });
    }
    if (url.pathname === "/api/v1/employee/attendance/check-out") {
      if (rec.date !== today()) return err(res, 409, "not_checked_in", "No check-in found for today.");
      if (rec.check_out) return err(res, 409, "already_checked_out", "Already checked out today.");
      rec.check_out = new Date().toTimeString().slice(0, 5);
      return ok(res, 200, "Check-out recorded.", { record: rec });
    }
    if (url.pathname === "/api/v1/employee/attendance/summary")
      return ok(res, 200, "Attendance summary loaded.", { present: 12, absent: 1, late: 2, half_day: 0, leave: 1, holidays: 1, week_offs: 4, total_working_hours: 96.5 });
    if (url.pathname === "/api/v1/employee/attendance/policy")
      return ok(res, 200, "Policy loaded.", { workday_start: "09:00", late_grace_minutes: 10, weekly_off_days: ["Sunday"], holidays: [] });
    return err(res, 404, "not_found", "Not found");
  });
}).listen(9999, () => console.log("mock laravel on :9999"));
