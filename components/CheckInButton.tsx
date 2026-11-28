import { Loader2, LogIn } from "lucide-react";

export function CheckInButton({ onClick, disabled, loading }: { onClick: () => void; disabled: boolean; loading: boolean }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className="flex min-h-[72px] w-full items-center justify-center gap-2 rounded-2xl bg-brand px-4 py-4 text-base font-bold tracking-wide text-white shadow-card transition-colors hover:bg-brand-dark focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 disabled:cursor-not-allowed disabled:bg-gray-200 disabled:text-gray-400 disabled:shadow-none"
    >
      {loading ? <Loader2 className="h-5 w-5 animate-spin" /> : <LogIn className="h-5 w-5" />}
      CHECK IN
    </button>
  );
}
