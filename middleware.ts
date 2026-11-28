import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE } from "@/lib/config";
import { decryptSession } from "@/lib/session-crypto";
import { adminPortalRedirect, employeePortalRedirect } from "@/lib/admin-access";
import { config as appConfig } from "@/lib/config";

const PROTECTED = ["/dashboard", "/attendance", "/profile", "/leave", "/admin"];
const EMPLOYEE_PORTAL = ["/dashboard", "/attendance", "/history", "/profile", "/leave"];

export async function middleware(req: NextRequest) {
  const { pathname } = req.nextUrl;
  const session = await decryptSession(req.cookies.get(SESSION_COOKIE)?.value);
  const isProtected = PROTECTED.some((p) => pathname === p || pathname.startsWith(p + "/"));

  if (isProtected && !session) {
    const url = req.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    return NextResponse.redirect(url);
  }
  const adminRedirect = pathname === "/admin" ? "/admin/attendance" : adminPortalRedirect(session?.role);
  if ((pathname === "/admin" || pathname.startsWith("/admin/")) && adminRedirect) {
    const url = req.nextUrl.clone();
    url.pathname = adminRedirect;
    url.search = "";
    return NextResponse.redirect(url);
  }
  const employeeRedirect = employeePortalRedirect(session?.role, appConfig.allowDualPortal());
  if (EMPLOYEE_PORTAL.some((p) => pathname === p || pathname.startsWith(p + "/")) && employeeRedirect) {
    const url = req.nextUrl.clone();
    url.pathname = employeeRedirect;
    url.search = "";
    return NextResponse.redirect(url);
  }
  if (pathname === "/history") {
    const url = req.nextUrl.clone();
    url.pathname = "/attendance";
    return NextResponse.redirect(url);
  }
  // /login is never redirected here, so a stale/rejected session cookie can never cause a redirect loop.
  return NextResponse.next();
}

export const config = {
  matcher: ["/dashboard/:path*", "/attendance/:path*", "/history/:path*", "/profile/:path*", "/leave/:path*", "/admin/:path*"],
};
