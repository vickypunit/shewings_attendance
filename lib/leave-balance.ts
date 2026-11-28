export type LeaveBalanceItem = {
  code: string;
  name: string;
  is_paid: boolean;
  unit: "day" | "half_day";
  allotted: number;
  used: number;
  pending: number;
  available: number;
  carry_forward: number;
};

export function splitEmployeeBalances<T extends LeaveBalanceItem>(items: T[]) {
  return {
    paid: items.filter((item) => item.is_paid),
    unpaid: items.filter((item) => !item.is_paid),
  };
}

export function leaveUnitLabel(unit: LeaveBalanceItem["unit"]): "days" | "half-days" {
  return unit === "half_day" ? "half-days" : "days";
}

export function carryForwardHint(value: number): string | null {
  return value > 0 ? `${value} carried forward from last year` : null;
}
