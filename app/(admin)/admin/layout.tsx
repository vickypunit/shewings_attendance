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
  return <div className="min-h-screen bg-gray-50"><header className="sticky top-0 z-40 border-b bg-white"><div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-2"><Link className="shrink-0" href="/admin/attendance" aria-label="SHEWings"><Logo height={30} /></Link><nav className="flex flex-wrap items-center gap-2 sm:gap-4" aria-label="Admin"><Link className="rounded-lg px-2 py-2 text-sm font-semibold text-brand" href="/admin/attendance">Attendance</Link><Link className="rounded-lg px-2 py-2 text-sm font-semibold text-gray-700" href="/admin/overtime">Extra hours</Link><Link className="rounded-lg px-2 py-2 text-sm font-semibold text-gray-700" href="/admin/extra-day">Extra Day Approvals</Link>{session.role === "dual" && <Link className="rounded-lg px-2 py-2 text-sm font-semibold text-gray-700" href="/dashboard">My Dashboard</Link>}</nav><div className="ml-auto flex items-center gap-3"><span className="hidden text-sm text-gray-600 sm:inline">{session.user.name}</span><LogoutButton /></div></div></header><main className="mx-auto max-w-6xl space-y-5 px-4 py-6"><p className="text-sm font-medium text-gray-600">Welcome {session.user.name || "Admin"}</p>{children}</main></div>;
}
