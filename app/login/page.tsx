import { Logo } from "@/components/Logo";
import { LoginForm } from "@/components/LoginForm";

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ expired?: string }> }) {
  const { expired } = await searchParams;
  return (
    <main className="flex min-h-screen flex-col items-center justify-center bg-gray-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex justify-center">
          <Logo height={56} priority />
        </div>
        <div className="card p-6 sm:p-8">
          <h1 className="text-center text-xl font-semibold text-gray-900">Employee Attendance Portal</h1>
          <p className="mt-1.5 text-center text-sm text-gray-500">Welcome back. Sign in to mark your attendance.</p>
          <LoginForm sessionExpired={expired === "1"} />
        </div>
        <p className="mt-6 text-center text-xs text-gray-400">Only authorised SHEWings employees and interns can sign in.</p>
      </div>
    </main>
  );
}
