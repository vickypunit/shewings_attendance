import { redirect } from "next/navigation";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { LogoutButton } from "@/components/LogoutButton";
import { canViewAdmin } from "@/lib/admin-access";
import { Logo } from "@/components/Logo";

export const dynamic = "force-dynamic";

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  if (!canViewAdmin(session.role)) redirect("/dashboard");
  return (
    <div className="min-h-screen bg-gray-50">
      <header className="sticky top-0 z-40 border-b bg-white">
        <div className="mx-auto max-w-6xl px-4 py-3">
          <div className="flex items-center justify-between gap-3">
            <Link className="shrink-0" href="/admin/attendance" aria-label="SHEWings"><Logo height={30} /></Link>
            <div className="flex min-w-0 items-center gap-2 sm:gap-3">
              <span className="max-w-32 truncate text-sm text-gray-600 sm:max-w-none">{session.user.name}</span>
              <LogoutButton />
            </div>
          </div>
          <nav className="-mx-1 mt-3 flex gap-1 overflow-x-auto px-1 pb-1 sm:gap-2" aria-label="Admin">
            <Link className="shrink-0 rounded-lg bg-gray-50 px-3 py-2 text-sm font-semibold text-brand" href="/admin/attendance">Attendance</Link>
            <Link className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50" href="/admin/overtime">Extra hours</Link>
            <Link className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50" href="/admin/extra-day">Extra Day Approvals</Link>
            {session.role === "dual" && <Link className="shrink-0 rounded-lg px-3 py-2 text-sm font-semibold text-gray-700 hover:bg-gray-50" href="/dashboard">My Dashboard</Link>}
          </nav>
        </div>
      </header>
      <main className="mx-auto max-w-6xl space-y-5 px-3 py-5 sm:px-4 sm:py-6">
        <p className="px-1 text-sm font-medium text-gray-600">Welcome {session.user.name || "Admin"}</p>
        {children}
      </main>
    </div>
  );
}
