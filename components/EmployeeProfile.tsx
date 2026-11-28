import { Briefcase, Building2, Hash, Mail, UserRound } from "lucide-react";
import type { EmployeeUser } from "@/lib/normalize";

export function EmployeeProfile({ user }: { user: EmployeeUser }) {
  const rows = [
    { icon: UserRound, label: "Name", value: user.name },
    { icon: Hash, label: "Employee ID", value: user.employeeId },
    { icon: Briefcase, label: "Designation", value: user.designation },
    { icon: Building2, label: "Department", value: user.department },
    { icon: Mail, label: "Email", value: user.email },
    { icon: Briefcase, label: "Employee type", value: user.employeeType },
  ].filter((r) => r.value);

  return (
    <div className="space-y-4">
      <h1 className="text-xl font-semibold text-gray-900">My profile</h1>
      <div className="card divide-y divide-gray-100">
        {rows.length === 0 ? (
          <p className="p-6 text-sm text-gray-500">No profile details were provided by the server.</p>
        ) : (
          rows.map(({ icon: Icon, label, value }) => (
            <div key={label} className="flex items-center gap-3 px-5 py-4">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-brand-soft text-brand">
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <p className="text-xs text-gray-500">{label}</p>
                <p className="truncate text-sm font-medium text-gray-900">{value}</p>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
