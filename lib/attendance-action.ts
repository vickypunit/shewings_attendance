import "server-only";
import { NextResponse } from "next/server";
import { ENDPOINTS } from "./config";
import { laravel } from "./laravel";
import { failure, requireSession } from "./proxy";

export async function recordAttendance(kind: "in" | "out", request: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;

  let form: FormData;
  try {
    form = await request.formData();
  } catch {
    return NextResponse.json({ message: "Upload a camera photo and allow location access to mark attendance." }, { status: 400 });
  }
  const photo = form.get("photo");
  const latitude = form.get("latitude");
  const longitude = form.get("longitude");
  const accuracy = form.get("location_accuracy_m");
  if (!(photo instanceof File) || !photo.size || !photo.type.startsWith("image/") || typeof latitude !== "string" || typeof longitude !== "string" ||
      !Number.isFinite(Number(latitude)) || !Number.isFinite(Number(longitude)) ||
      (accuracy !== null && (typeof accuracy !== "string" || !Number.isFinite(Number(accuracy)))) ||
      [...form.keys()].some((key) => !["photo", "latitude", "longitude", "location_accuracy_m"].includes(key))) {
    return NextResponse.json({ message: "A valid photo, latitude, and longitude are required." }, { status: 422 });
  }
  const res = await laravel(kind === "in" ? ENDPOINTS.checkIn : ENDPOINTS.checkOut, { method: "POST", token: auth.session.token, form });
  if (!res.ok) return failure(res);

  const payload = typeof res.body === "object" && res.body !== null && !Array.isArray(res.body)
    ? res.body as Record<string, unknown>
    : {};
  return NextResponse.json({
    ...payload,
    ok: true,
    message: res.message ?? (kind === "in" ? "Checked in successfully." : "Checked out successfully."),
  });
}
