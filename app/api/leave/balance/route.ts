import { ENDPOINTS } from "@/lib/config";
import { leaveRequest } from "@/lib/leave-proxy";

export async function GET() {
  return leaveRequest({ employee: ENDPOINTS.leaveBalance, intern: ENDPOINTS.internLeaveBalance });
}
