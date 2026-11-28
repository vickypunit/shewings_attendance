import { AdminAttendanceClient } from "@/components/AdminAttendanceClient";
export default async function AdminPersonAttendancePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <AdminAttendanceClient key={id} mode="person" personId={id} />;
}
