import Link from "next/link";
import { Logo } from "./Logo";
import { Sidebar } from "./Sidebar";
import { LogoutButton } from "./LogoutButton";

export function Header({ name, showAdmin = false, showOvertime = false }: { name: string | null; showAdmin?: boolean; showOvertime?: boolean }) {
  const initial = (name ?? "?").trim().charAt(0).toUpperCase() || "?";
  return (
    <header className="sticky top-0 z-40 border-b border-gray-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-14 max-w-5xl items-center justify-between gap-3 px-4 sm:h-16">
        <div className="flex items-center gap-6">
          <Link href="/dashboard" aria-label="SHEWings home">
            <Logo height={32} priority />
          </Link>
          <Sidebar variant="top" showAdmin={showAdmin} showOvertime={showOvertime} />
        </div>
        <div className="flex items-center gap-2">
          <Link href="/profile" className="flex items-center gap-2 rounded-full border border-gray-200 py-1 pl-1 pr-3 text-sm hover:bg-gray-50" aria-label="My profile">
            <span className="flex h-8 w-8 items-center justify-center rounded-full bg-brand text-sm font-semibold text-white">{initial}</span>
            <span className="hidden max-w-[10rem] truncate font-medium text-gray-800 sm:block">{name ?? "Employee"}</span>
          </Link>
          <LogoutButton />
        </div>
      </div>
    </header>
  );
}
