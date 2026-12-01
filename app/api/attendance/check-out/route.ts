import { recordAttendance } from "@/lib/attendance-action";

export async function POST(request: Request) {
  return recordAttendance("out", request);
}
