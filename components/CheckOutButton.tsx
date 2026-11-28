import { Loader2, LogOut } from "lucide-react";

export function CheckOutButton({ onClick, disabled, loading }: { onClick: () => void; disabled: boolean; loading: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-brand bg-white px-4 py-4 text-base font-bold tracking-wide text-brand transition-colors hover:bg-brand-soft focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:border-gray-200 disabled:bg-gray-100 disabled:text-gray-400"
    >
      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogOut className="h-5 w-5" />}
      CHECK OUT
    </button>
  );
}
