import { NextResponse } from "next/server";
import { config } from "@/lib/config";
import { clearSession } from "@/lib/session";
import { requireSession } from "@/lib/proxy";
import { laravel } from "@/lib/laravel";

export async function GET(request: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  const params = new URL(request.url).searchParams;
  if (params.get("scope") === "admin") {
    // Reuse the backend attendance authorization used by the admin list. This
    // keeps photo access aligned with the account's attendance.manage access.
    const access = await laravel("/api/v1/attendance", { token: auth.session.token, query: { per_page: "1" } });
    if (!access.ok) {
      if (access.status === 401) {
        await clearSession();
        return NextResponse.json({ code: "session_expired", message: "Your session has expired. Please log in again." }, { status: 401 });
      }
      return NextResponse.json({ code: access.status === 403 ? "attendance_forbidden" : "permission_check_failed", message: access.status === 403 ? "You do not have permission to view attendance evidence." : "Could not verify attendance evidence access." }, { status: access.status === 403 ? 403 : 502 });
    }
  }
  const raw = params.get("url");
  if (!raw) return NextResponse.json({ message: "Photo URL is required." }, { status: 400 });
  let target: URL;
  let base: URL;
  try {
    base = new URL(config.apiBase());
    target = new URL(raw, base);
  } catch {
    return NextResponse.json({ message: "Invalid photo URL." }, { status: 400 });
  }
  const basePath = base.pathname.replace(/\/$/, "");
  if (target.origin !== base.origin || (basePath && target.pathname !== basePath && !target.pathname.startsWith(`${basePath}/`))) {
    return NextResponse.json({ message: "Invalid photo URL." }, { status: 400 });
  }
  try {
    const response = await fetch(target, { headers: { Authorization: `Bearer ${auth.session.token}`, Accept: "image/*" }, cache: "no-store", signal: AbortSignal.timeout(15000) });
    if (response.status === 401) {
      // The admin attendance permission check above already validated the
      // session. A media URL can reject access independently; don't log the
      // user out because one photo URL is unavailable.
      if (params.get("scope") === "admin") {
        return NextResponse.json({ code: "photo_forbidden", message: "Attendance photo is unavailable." }, { status: 403 });
      }
      await clearSession();
      return NextResponse.json({ code: "session_expired", message: "Your session has expired. Please log in again." }, { status: 401 });
    }
    if (!response.ok) return NextResponse.json({ code: response.status === 403 ? "photo_forbidden" : "photo_unavailable", message: "Attendance photo is unavailable." }, { status: response.status >= 500 ? 502 : response.status });
    const contentType = response.headers.get("content-type") ?? "";
    if (!contentType.startsWith("image/")) return NextResponse.json({ message: "Attendance photo is unavailable." }, { status: 502 });
    return new NextResponse(await response.arrayBuffer(), { headers: { "Content-Type": contentType, "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff" } });
  } catch {
    return NextResponse.json({ message: "Could not load attendance photo." }, { status: 502 });
  }
}
