import { NextResponse } from "next/server";
import { config, ENDPOINTS } from "@/lib/config";
import { clearSession } from "@/lib/session";
import { requireSession } from "@/lib/proxy";

export async function GET() {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  try {
    const response = await fetch(`${config.apiBase()}${ENDPOINTS.me}/photo`, {
      headers: { Authorization: `Bearer ${auth.session.token}`, Accept: "image/*" },
      cache: "no-store",
      signal: AbortSignal.timeout(15000),
    });
    if (response.status === 401) {
      await clearSession();
      return NextResponse.json({ message: "Your session has expired. Please log in again." }, { status: 401 });
    }
    if (!response.ok) return NextResponse.json({ message: response.status >= 500 ? "The service is temporarily unavailable." : "Profile photo is unavailable." }, { status: response.status >= 500 ? 502 : response.status });
    return new NextResponse(await response.arrayBuffer(), {
      headers: {
        "Content-Type": response.headers.get("content-type") ?? "application/octet-stream",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return NextResponse.json({ message: "Could not reach the profile service." }, { status: 502 });
  }
}
