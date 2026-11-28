"use client";

import { LogOut } from "lucide-react";
import { useState } from "react";
import { logout } from "@/services/auth-api";

export function LogoutButton() {
  const [loading, setLoading] = useState(false);

  async function handleLogout() {
    if (loading) return;
    setLoading(true);
    await logout();
    window.location.assign("/login");
  }

  return (
    <button
      type="button"
      onClick={() => void handleLogout()}
      disabled={loading}
      className="inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm font-medium text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900 disabled:opacity-60 sm:px-3"
      aria-label="Log out"
    >
      <LogOut className="h-4 w-4" />
      <span>{loading ? "Logging out…" : "Log out"}</span>
    </button>
  );
}
