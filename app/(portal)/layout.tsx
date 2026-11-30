import { redirect } from "next/navigation";
import { Header } from "@/components/Header";
import { Sidebar } from "@/components/Sidebar";
import { getSession } from "@/lib/session";
import { canViewAdmin, employeePortalRedirect } from "@/lib/admin-access";
import { config as appConfig } from "@/lib/config";

export const dynamic = "force-dynamic";

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const session = await getSession();
  if (!session) redirect("/login");
  const employeeRedirect = employeePortalRedirect(session.role, appConfig.allowDualPortal());
  if (employeeRedirect) redirect(employeeRedirect);
  return (
    <div className="min-h-screen bg-gray-50">
      <Header name={session.user.name} showAdmin={canViewAdmin(session.role)} showOvertime={!/intern/i.test(session.user.employeeType ?? "")} />
      <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-5 md:pb-10 md:pt-8">{children}</main>
      <Sidebar variant="bottom" showOvertime={!/intern/i.test(session.user.employeeType ?? "")} />
    </div>
  );
}
