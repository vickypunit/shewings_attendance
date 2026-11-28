"use client";

import { CalendarDays, Home, User, CalendarPlus } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/lib/utils";

const items = [
  { href: "/dashboard", label: "Home", icon: Home },
  { href: "/attendance", label: "History", icon: CalendarDays },
  { href: "/leave", label: "Leave", icon: CalendarPlus },
  { href: "/profile", label: "Profile", icon: User },
];

/** "top": inline links in the header on md+ screens. "bottom": thumb-friendly tab bar on phones. */
export function Sidebar({ variant, showAdmin = false }: { variant: "top" | "bottom"; showAdmin?: boolean }) {
  const pathname = usePathname();
  const visibleItems = showAdmin ? [...items, { href: "/admin/attendance", label: "Admin", icon: CalendarDays }] : items;

  if (variant === "top") {
    return (
      <nav className="hidden items-center gap-1 md:flex" aria-label="Main">
        {visibleItems.map(({ href, label }) => {
          const active = pathname === href;
          return (
            <Link
              key={href}
              href={href}
              aria-current={active ? "page" : undefined}
              className={cn("rounded-lg px-3 py-2 text-sm font-medium transition-colors", active ? "bg-brand-soft text-brand" : "text-gray-600 hover:bg-gray-100")}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    );
  }

  return (
    <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-gray-200 bg-white md:hidden" aria-label="Main">
      <ul className={`mx-auto grid max-w-md ${showAdmin ? "grid-cols-5" : "grid-cols-4"}`}>
        {visibleItems.map(({ href, label, icon: Icon }) => {
          const active = pathname === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={active ? "page" : undefined}
                className={cn("flex flex-col items-center gap-0.5 py-2.5 text-xs font-medium", active ? "text-brand" : "text-gray-500")}
              >
                <Icon className="h-5 w-5" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
