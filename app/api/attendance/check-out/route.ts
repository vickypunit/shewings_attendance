import { recordAttendance } from "@/lib/attendance-action";

export async function POST() {
  return recordAttendance("out");
}
