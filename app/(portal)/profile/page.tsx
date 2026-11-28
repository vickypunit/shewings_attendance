import { redirect } from "next/navigation";
import { EmployeeProfile } from "@/components/EmployeeProfile";
import { getSession } from "@/lib/session";

export default async function ProfilePage() {
  const session = await getSession();
  if (!session) redirect("/login");
  return <EmployeeProfile user={session.user} />;
}
