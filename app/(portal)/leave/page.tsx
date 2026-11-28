import { LeavePageClient } from "@/components/LeavePageClient";
import { getSession } from "@/lib/session";

export default async function LeavePage() {
  const session = await getSession();
  return <LeavePageClient employeeType={session?.user.employeeType ?? null} />;
}
