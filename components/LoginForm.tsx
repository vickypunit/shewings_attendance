"use client";

import { AlertCircle, Eye, EyeOff, Loader2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { login } from "@/services/auth-api";

export function LoginForm({ sessionExpired }: { sessionExpired?: boolean }) {
  const router = useRouter();
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [show, setShow] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errors, setErrors] = useState<{ identifier?: string; password?: string }>({});
  const [apiError, setApiError] = useState<string | null>(null);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (loading) return;
    const next: typeof errors = {};
    if (!identifier.trim()) next.identifier = "Please enter your email.";
    if (!password) next.password = "Please enter your password.";
    setErrors(next);
    setApiError(null);
    if (Object.keys(next).length) return;

    setLoading(true);
    const res = await login(identifier.trim(), password, rememberMe);
    if (res.ok) {
      router.replace(res.destination);
      router.refresh();
      return; // keep loading state while navigating
    }
    setApiError(res.error.message);
    setLoading(false);
  }

  return (
    <form onSubmit={onSubmit} noValidate autoComplete="on" className="mt-6 space-y-4">
      {sessionExpired && !apiError && (
        <Banner tone="info">Your session has expired. Please sign in again.</Banner>
      )}
      {apiError && <Banner tone="error">{apiError}</Banner>}

      <div>
        <label htmlFor="identifier" className="mb-1.5 block text-sm font-medium text-gray-700">
          Email
        </label>
        <input
          id="identifier"
          name="username"
          type="email"
          inputMode="email"
          autoComplete="username"
          autoCapitalize="none"
          autoCorrect="off"
          className="input"
          value={identifier}
          onChange={(e) => setIdentifier(e.target.value)}
          aria-invalid={!!errors.identifier}
          disabled={loading}
        />
        {errors.identifier && <p className="mt-1 text-xs text-brand">{errors.identifier}</p>}
      </div>

      <div>
        <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-gray-700">
          Password
        </label>
        <div className="relative">
          <input
            id="password"
            name="password"
            type={show ? "text" : "password"}
            autoComplete="current-password"
            className="input pr-12"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            aria-invalid={!!errors.password}
            disabled={loading}
          />
          <button
            type="button"
            onClick={() => setShow((s) => !s)}
            aria-label={show ? "Hide password" : "Show password"}
            className="absolute inset-y-0 right-0 flex w-12 items-center justify-center text-gray-400 hover:text-gray-600"
          >
            {show ? <EyeOff className="h-5 w-5" /> : <Eye className="h-5 w-5" />}
          </button>
        </div>
        {errors.password && <p className="mt-1 text-xs text-brand">{errors.password}</p>}
      </div>

      <label className="flex cursor-pointer items-center gap-2 text-sm text-gray-700">
        <input type="checkbox" name="rememberMe" checked={rememberMe} onChange={(e) => setRememberMe(e.target.checked)} disabled={loading} className="h-4 w-4 rounded border-gray-300 accent-brand" />
        Remember me on this device
      </label>

      <button type="submit" className="btn-primary w-full py-3.5 text-base" disabled={loading}>
        {loading ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" /> Signing in…
          </>
        ) : (
          "Sign in"
        )}
      </button>
      <p className="text-center text-xs text-gray-500">Your browser can offer to save your email and password.</p>
    </form>
  );
}

function Banner({ tone, children }: { tone: "error" | "info"; children: React.ReactNode }) {
  const cls = tone === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-amber-200 bg-amber-50 text-amber-800";
  return (
    <div role="alert" className={`flex items-start gap-2 rounded-xl border px-3.5 py-3 text-sm ${cls}`}>
      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
      <span>{children}</span>
    </div>
  );
}
