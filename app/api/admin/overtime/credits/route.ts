import { NextResponse } from "next/server";
import { laravel } from "@/lib/laravel";
import { failure, requireSession } from "@/lib/proxy";

export async function POST(request: Request) {
  const auth = await requireSession();
  if ("response" in auth) return auth.response;
  let body: { employee_id?: unknown; hours?: unknown; description?: unknown };
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ message: "Invalid extra-hours credit." }, { status: 400 });
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return NextResponse.json({ message: "Invalid extra-hours credit." }, { status: 400 });
  }
  const employeeId = typeof body.employee_id === "number" ? String(body.employee_id) : typeof body.employee_id === "string" ? body.employee_id : "";
  const hours = typeof body.hours === "number" ? body.hours : typeof body.hours === "string" ? Number(body.hours) : NaN;
  const description = typeof body.description === "string" ? body.description.trim() : "";
  if (!/^\d+$/.test(employeeId) || Number(employeeId) < 1 || !Number.isFinite(hours) || hours <= 0 || hours > 1000 || !description || description.length > 1000) {
    return NextResponse.json({ message: "Enter an employee, valid hours, and details of up to 1000 characters." }, { status: 422 });
  }
  const result = await laravel("/api/v1/overtime/credits", {
    method: "POST",
    token: auth.session.token,
    json: { employee_id: Number(employeeId), hours, description },
  });
  if (!result.ok) return failure(result);
  return NextResponse.json(result.body, { status: result.status, headers: { "Cache-Control": "no-store" } });
}
