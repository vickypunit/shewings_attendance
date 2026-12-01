"use client";

import { AlertCircle, RefreshCw } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatMinutes, type AttendancePolicy, type EmployeeUser } from "@/lib/normalize";
import { TIMEZONE } from "@/lib/app-config";
import { checkIn, checkOut, getAttendancePolicy, getServerTime } from "@/services/attendance-api";
import { formatTime, secondsInTimezone, timeOfDaySeconds } from "@/lib/utils";
import { AttendanceCard } from "./AttendanceCard";
import { AttendanceHistory } from "./AttendanceHistory";
import { SummaryCards } from "./SummaryCards";
import { CheckInButton } from "./CheckInButton";
import { CheckOutButton } from "./CheckOutButton";
import { ClockGreeting } from "./ClockGreeting";
import { DashboardSkeleton } from "./LoadingSkeleton";
import { useToast } from "./Toast";
import { useMyAttendance } from "./useMyAttendance";

type ServerClock = { offsetMs: number; timezone: string };

export function DashboardClient({ user }: { user: EmployeeUser }) {
  const toast = useToast();
  const { data, error, loading, reload } = useMyAttendance();
  const [pending, setPending] = useState<"in" | "out" | null>(null);
  const [policy, setPolicy] = useState<AttendancePolicy | null>(null);
  const [serverClock, setServerClock] = useState<ServerClock | null>(null);
  const [serverNow, setServerNow] = useState<Date | null>(null);
  const [timingError, setTimingError] = useState<string | null>(null);
  const [currentShift, setCurrentShift] = useState<{ name: string; start: string; end: string; requiredMinutes: number | null } | null>(null);
  const lock = useRef(false); // blocks double taps before state updates

  useEffect(() => {
    let active = true;
    void fetch("/api/auth/me", { cache: "no-store" }).then((response) => response.ok ? response.json() : null).then((body) => {
      if (!active) return;
      const data = body?.data ?? body;
      const shift = data?.current_shift;
      if (shift && typeof shift.name === "string" && typeof shift.start === "string" && typeof shift.end === "string") {
        setCurrentShift({ name: shift.name, start: shift.start, end: shift.end, requiredMinutes: typeof shift.required_minutes === "number" ? shift.required_minutes : null });
      }
    }).catch(() => undefined);
    return () => { active = false; };
  }, []);

  useEffect(() => {
    let active = true;
    let syncing = false;

    async function syncTiming() {
      if (syncing) return;
      syncing = true;
      const requestStartedAt = Date.now();
      const [policyResult, timeResult] = await Promise.all([getAttendancePolicy(), getServerTime()]);
      const responseReceivedAt = Date.now();

      if (!active) return;
      if (!policyResult.ok || !timeResult.ok) {
        setPolicy(null);
        setServerClock(null);
        setTimingError(
          !policyResult.ok
            ? policyResult.error.message
            : !timeResult.ok
              ? timeResult.error.message
              : "Attendance timing is unavailable."
        );
        syncing = false;
        return;
      }

      const serverTimeMs = Date.parse(timeResult.data.serverTime);
      if (!Number.isFinite(serverTimeMs)) {
        setPolicy(null);
        setServerClock(null);
        setTimingError("Attendance server returned an invalid time.");
        syncing = false;
        return;
      }

      const nextPolicy = policyResult.data;
      const nextClock = {
        offsetMs: serverTimeMs - (requestStartedAt + responseReceivedAt) / 2,
        timezone: timeResult.data.timezone,
      };
      if (
        [nextPolicy.workdayStart, nextPolicy.checkinOpensAt, nextPolicy.onTimeUntil, nextPolicy.workdayEnd].some(
          (time) => timeOfDaySeconds(time) === null
        )
      ) {
        setPolicy(nextPolicy);
        setServerClock(nextClock);
        setTimingError("Attendance policy has an invalid time window.");
        syncing = false;
        return;
      }

      setPolicy(nextPolicy);
      setServerClock(nextClock);
      setTimingError(null);
      syncing = false;
    }

    void syncTiming();
    const refresh = window.setInterval(() => void syncTiming(), 30_000);
    return () => {
      active = false;
      window.clearInterval(refresh);
    };
  }, []);

  useEffect(() => {
    if (!serverClock) {
      setServerNow(null);
      return;
    }

    const update = () => setServerNow(new Date(Date.now() + serverClock.offsetMs));
    update();
    const tick = window.setInterval(update, 1000);
    return () => window.clearInterval(tick);
  }, [serverClock]);

  const timezone = serverClock?.timezone ?? data?.timezone ?? TIMEZONE;
  const today = data?.todayRecord ?? null;
  const onTimeUntil = timeOfDaySeconds(policy?.onTimeUntil ?? null);
  const workdayEnd = timeOfDaySeconds(policy?.workdayEnd ?? null);
  const currentTime = serverNow ? secondsInTimezone(serverNow, timezone) : null;
  const timingReady = onTimeUntil !== null && workdayEnd !== null && currentTime !== null;
  const lateCheckin = timingReady && !today?.checkIn && currentTime > onTimeUntil;
  const canCheckIn = !!data && timingReady && !today?.checkIn;
  const canCheckOut = !!data && timingReady && !!today?.checkIn && !today?.checkOut;

  let timeWindowMessage = "Syncing with the server...";
  let timeWindowTone = "border-gray-200 bg-gray-50 text-gray-700";
  if (timingError) {
    timeWindowMessage = timingError;
    timeWindowTone = "border-red-200 bg-red-50 text-red-800";
  } else if (timingReady && policy) {
    if (today?.checkOut) {
      timeWindowMessage = "Attendance is complete for today.";
      timeWindowTone = "border-green-200 bg-green-50 text-green-800";
    } else if (today?.checkIn) {
      if ((today.lateMinutes ?? 0) > 0 || /late/i.test(today.status ?? "")) {
        timeWindowMessage = today.lateMinutes ? `Check-in recorded ${today.lateMinutes} min late.` : "Check-in was recorded as late.";
        timeWindowTone = "border-amber-200 bg-amber-50 text-amber-900";
      } else {
        timeWindowMessage = `Check-in recorded at ${formatTime(today.checkIn, timezone)}.`;
        timeWindowTone = "border-green-200 bg-green-50 text-green-800";
      }
    } else if (!lateCheckin) {
      timeWindowMessage = `On-time check-in until ${formatTime(policy.onTimeUntil, timezone)}`;
      timeWindowTone = "border-green-200 bg-green-50 text-green-800";
    } else {
      timeWindowMessage = "If you check in now, you’ll be marked late.";
      timeWindowTone = "border-amber-200 bg-amber-50 text-amber-900";
    }
  }

  async function act(kind: "in" | "out") {
    if (lock.current) return;
    if (!timingReady) {
      toast.error("Unable to sync with the server. Please try again shortly.");
      return;
    }

    lock.current = true;
    setPending(kind);
    try {
      const form = await createAttendanceForm();
      if (!form.ok) {
        toast.error(form.message);
        return;
      }
      const freshTime = await getServerTime();
      if (!freshTime.ok) {
        toast.error(freshTime.error.message);
        return;
      }

      const actionTime = new Date(freshTime.data.serverTime);
      const actionSeconds = secondsInTimezone(actionTime, freshTime.data.timezone);
      setServerClock({ offsetMs: actionTime.getTime() - Date.now(), timezone: freshTime.data.timezone });

      if (kind === "in") {
        const shiftStart = timeOfDaySeconds(currentShift?.start ?? null);
        const earlyArrival = shiftStart !== null && actionSeconds < shiftStart;
        if (!earlyArrival && actionSeconds > onTimeUntil && !window.confirm("If you check in now, you’ll be marked late. Continue?")) return;
      } else if (actionSeconds < workdayEnd && !window.confirm("You will be marked as leaving early. Continue?")) {
        return;
      }

      const res = await (kind === "in" ? checkIn(form.data) : checkOut(form.data));
      if (res.ok) {
        toast.success(res.data.message);
        await reload(true); // success is shown only after the backend confirmed; state comes from the backend
      } else {
        toast.error(res.error.message);
        await reload(true);
      }
    } finally {
      setPending(null);
      lock.current = false;
    }
  }

  async function createAttendanceForm(): Promise<{ ok: true; data: FormData } | { ok: false; message: string }> {
    if (!navigator.mediaDevices?.getUserMedia) return { ok: false, message: "Camera access is unavailable. Please use a device with a camera and allow camera permission." };
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "user" }, audio: false });
    } catch (error) {
      const name = error instanceof DOMException ? error.name : "";
      return { ok: false, message: name === "NotAllowedError" || name === "SecurityError" ? "Camera permission is required to mark attendance. Allow camera access and try again." : "Could not access the camera. Check that it is connected and not being used by another app." };
    }
    let photo: File;
    try {
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play();
      await new Promise<void>((resolve, reject) => {
        if (video.videoWidth > 0) return resolve();
        video.onloadedmetadata = () => resolve();
        video.onerror = () => reject(new Error("Camera frame unavailable"));
      });
      const canvas = document.createElement("canvas");
      canvas.width = video.videoWidth;
      canvas.height = video.videoHeight;
      const context = canvas.getContext("2d");
      if (!context || canvas.width === 0 || canvas.height === 0) throw new Error("Camera frame unavailable");
      context.drawImage(video, 0, 0);
      const blob = await new Promise<Blob>((resolve, reject) => canvas.toBlob((result) => result ? resolve(result) : reject(new Error("Photo capture failed")), "image/jpeg", 0.85));
      photo = new File([blob], "attendance.jpg", { type: "image/jpeg" });
    } catch {
      return { ok: false, message: "Could not take a photo. Please allow camera access and try again." };
    } finally {
      stream.getTracks().forEach((track) => track.stop());
    }

    const position = await new Promise<GeolocationPosition | null>((resolve) => {
      if (!navigator.geolocation) return resolve(null);
      navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 });
    });
    if (!position) return { ok: false, message: "Location permission is required to mark attendance. Allow location access and try again." };
    const form = new FormData();
    form.append("photo", photo);
    form.append("latitude", String(position.coords.latitude));
    form.append("longitude", String(position.coords.longitude));
    if (Number.isFinite(position.coords.accuracy)) form.append("location_accuracy_m", String(position.coords.accuracy));
    return { ok: true, data: form };
  }

  const info: Array<[string, string | null]> = [
    ["Employee ID", user.employeeId],
    ["Designation", user.designation],
    ["Department", user.department],
    ["Type", user.employeeType],
  ];
  const shownInfo = info.filter(([, v]) => v);

  return (
    <div className="space-y-4">
      <ClockGreeting name={user.name} timezone={timezone} now={serverNow} />

      {(currentShift || today?.extraMinutes != null) && <section className="card flex flex-wrap items-center gap-x-6 gap-y-2 px-4 py-3 text-sm" aria-label="Shift and extra time">
        {currentShift && <p className="text-gray-700"><span className="font-semibold">Your shift:</span> {currentShift.start} - {currentShift.end} <span className="text-gray-500">({currentShift.name})</span>{currentShift.requiredMinutes !== null && <span className="ml-2 text-gray-500">· {formatMinutes(currentShift.requiredMinutes)} required</span>}</p>}
        {today?.extraMinutes != null && today.extraMinutes > 0 && <p className="font-semibold text-amber-800">Overtime · {today.overtimeStatus === "approved" ? "Approved" : today.overtimeStatus === "rejected" ? "Rejected" : "Pending approval"}: {formatMinutes(today.overtimeEligibleMinutes ?? today.extraMinutes)}</p>}
      </section>}

      <section className="card p-5" aria-label="Today's attendance window">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-base font-semibold text-gray-900">Today's attendance window</h2>
          {serverNow && (
            <p className="text-sm font-medium tabular-nums text-gray-600">
              Server time: {serverNow.toLocaleTimeString("en-IN", { timeZone: timezone, hour: "2-digit", minute: "2-digit", hour12: true }).toUpperCase()}
            </p>
          )}
        </div>
        <p className={`mt-3 rounded-xl border px-3.5 py-3 text-sm font-semibold ${timeWindowTone}`} role={timingError ? "alert" : undefined}>
          {timeWindowMessage}
        </p>
      </section>

      {shownInfo.length > 0 && (
        <section className="card grid grid-cols-2 gap-x-4 gap-y-3 p-5 sm:grid-cols-3" aria-label="Employee information">
          {shownInfo.map(([k, v]) => (
            <div key={k} className="min-w-0">
              <p className="text-xs text-gray-500">{k}</p>
              <p className="truncate text-sm font-medium text-gray-900">{v}</p>
            </div>
          ))}
        </section>
      )}

      {loading ? (
        <DashboardSkeleton />
      ) : error ? (
        <div className="card flex flex-col items-center gap-3 p-6 text-center" role="alert">
          <AlertCircle className="h-8 w-8 text-brand" />
          <p className="text-sm text-gray-700">{error}</p>
          <button onClick={() => reload()} className="btn-primary">
            <RefreshCw className="h-4 w-4" /> Try again
          </button>
        </div>
      ) : (
        <>
          <AttendanceCard record={today} timezone={timezone} shiftStart={currentShift?.start ?? today?.shift?.start ?? policy?.workdayStart} />
          <div className="grid grid-cols-2 gap-3">
            <CheckInButton onClick={() => act("in")} disabled={!canCheckIn || pending !== null} loading={pending === "in"} />
            <CheckOutButton onClick={() => act("out")} disabled={!canCheckOut || pending !== null} loading={pending === "out"} />
          </div>
          <SummaryCards month={(data?.today ?? "").slice(0, 7) || new Date().toISOString().slice(0, 7)} refreshKey={today?.checkOut ?? today?.checkIn} />
          <section className="mt-6" aria-label="Recent attendance">
            <h2 className="mb-3 text-base font-semibold text-gray-900">Recent days</h2>
            <AttendanceHistory records={(data?.records ?? []).slice(0, 5)} timezone={timezone} variant="recent" />
          </section>
        </>
      )}
    </div>
  );
}
