import { HistoryPageClient } from "@/components/HistoryPageClient";
import { getSession } from "@/lib/session";

export default async function AttendancePage() {
  const session = await getSession();
  return <HistoryPageClient employeeType={session?.user.employeeType ?? null} />;
}
