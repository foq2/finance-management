"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { ApiClientError, authApi, userApi } from "../../lib/api";
import { enterDemoSession, getSession, saveSession } from "../../lib/auth";
import {
  AlertCircleIcon,
  BrandMark,
  CheckIcon,
  EyeIcon,
  EyeOffIcon,
  ShieldCheckIcon,
} from "../../components/icons";

export default function LoginPage() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (getSession()) {
      router.replace("/accounts");
    }
  }, [router]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setError("Please enter both your username and password.");
      return;
    }

    setLoading(true);
    try {
      const tokens = await authApi.login({
        username: trimmedUsername,
        password,
      });

      saveSession({
        accessToken: tokens.accessToken,
        refreshToken: tokens.refreshToken,
        remember,
      });

      // Hydrate user profile in the background if user-service is reachable
      await userApi.getProfile().catch(() => null);

      router.replace("/accounts");
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else {
        setError("Unable to sign in right now. Please try again.");
      }
    } finally {
      setLoading(false);
    }
  }

  function handleDemoLogin() {
    enterDemoSession();
    router.replace("/accounts");
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-surface lg:grid-cols-[1.08fr_1fr]">
      <aside className="relative hidden flex-col justify-between overflow-hidden bg-dark px-12 py-10 text-ink-inverse lg:flex [background-image:radial-gradient(circle_at_18%_12%,rgba(20,184,166,0.22)_0%,transparent_48%),radial-gradient(circle_at_86%_88%,rgba(15,118,110,0.24)_0%,transparent_46%)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 [background-image:linear-gradient(rgba(148,163,184,0.06)_1px,transparent_1px),linear-gradient(90deg,rgba(148,163,184,0.06)_1px,transparent_1px)] [background-size:36px_36px] [mask-image:radial-gradient(ellipse_at_center,black_45%,transparent_90%)]"
        />

        <div className="relative flex items-center gap-3">
          <BrandMark size={32} />
          <span className="text-[18px] font-semibold tracking-[-0.02em] text-white">
            FinLedger
          </span>
          <span className="rounded-full border border-teal-300/22 bg-teal-300/12 px-2 py-0.5 text-[11px] font-medium uppercase tracking-[0.04em] text-teal-300">
            Double-Entry
          </span>
        </div>

        <div className="relative my-auto max-w-[480px] py-9">
          <div className="mb-4 inline-flex items-center gap-2 text-xs font-medium text-teal-200">
            <span>Personal Finance Workspace</span>
          </div>
          <h1 className="mb-4 text-[clamp(28px,3vw,38px)] font-semibold leading-[1.16] tracking-[-0.03em] text-white">
            Every account, balanced to the cent.
          </h1>
          <p className="mb-8 text-[15px] leading-[1.6] text-slate-400">
            Organize your assets, liabilities, equity, income, and expenses in a
            structured chart of accounts backed by strict double-entry
            bookkeeping.
          </p>

          <div className="rounded-[14px] border border-slate-400/18 bg-[#131d31]/82 px-[22px] py-5 shadow-[0_24px_48px_-16px_rgba(0,0,0,0.45)] backdrop-blur-md">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-xs font-medium uppercase tracking-[0.06em] text-slate-400">
                Net Position Snapshot
              </span>
              <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/25 bg-emerald-500/14 px-2.5 py-[3px] text-[11px] font-medium text-emerald-300">
                <CheckIcon size={12} />
                Ledger Balanced
              </span>
            </div>
            <div className="mono mb-[18px] text-[30px] font-semibold tracking-[-0.03em] text-white">
              $89,474.10
            </div>
            <div className="grid grid-cols-3 gap-2.5 border-t border-slate-400/14 pt-4">
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Assets</span>
                <span className="mono text-sm font-semibold text-emerald-300">
                  $103,739.50
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Liabilities</span>
                <span className="mono text-sm font-semibold text-rose-300">
                  $14,265.40
                </span>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[11px] text-slate-400">Equity</span>
                <span className="mono text-sm font-semibold text-indigo-300">
                  $75,000.00
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className="relative flex items-center justify-between gap-4 border-t border-slate-400/14 pt-5 text-xs text-slate-500">
          <span className="inline-flex items-center gap-1.5 text-slate-400">
            <ShieldCheckIcon size={15} />
            JWT &amp; Redis session protection via API Gateway
          </span>
          <span className="mono">v1.0</span>
        </div>
      </aside>

      <main className="flex flex-col items-center justify-center bg-surface px-7 py-10">
        <div className="w-full max-w-[400px]">
          <div className="mb-7 flex items-center gap-2.5 lg:hidden">
            <BrandMark size={30} />
            <span className="text-[18px] font-semibold tracking-[-0.02em] text-ink-primary">
              FinLedger
            </span>
          </div>

          <header className="mb-7">
            <h2 className="mb-2 text-[26px] font-semibold tracking-[-0.025em] text-ink-primary">
              Sign in to your account
            </h2>
            <p className="text-sm leading-normal text-ink-muted">
              Enter your credentials to access your chart of accounts and
              balances.
            </p>
          </header>

          {error && (
            <div
              className="mb-5 flex animate-fade-in items-start gap-2.5 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] leading-[1.45] text-danger"
              role="alert"
            >
              <span className="mt-0.5 shrink-0">
                <AlertCircleIcon size={16} />
              </span>
              <span>{error}</span>
            </div>
          )}

          <form
            className="flex flex-col gap-[18px]"
            onSubmit={handleSubmit}
            noValidate
          >
            <div className="flex flex-col gap-1.5">
              <label
                className="text-[13px] font-medium text-ink-primary"
                htmlFor="username"
              >
                Username
              </label>
              <div className="relative flex items-center">
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  placeholder="Enter your username"
                  className="h-11 w-full rounded-[10px] border border-border-default bg-surface px-3.5 text-sm text-ink-primary outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 hover:border-border-strong focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-primary-ring)]"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                className="text-[13px] font-medium text-ink-primary"
                htmlFor="password"
              >
                Password
              </label>
              <div className="relative flex items-center">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="h-11 w-full rounded-[10px] border border-border-default bg-surface pl-3.5 pr-11 text-sm text-ink-primary outline-none transition-[border-color,box-shadow] placeholder:text-slate-400 hover:border-border-strong focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-primary-ring)]"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="absolute right-1.5 inline-flex h-[34px] w-[34px] items-center justify-center rounded-[6px] border-none bg-transparent text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  tabIndex={-1}
                >
                  {showPassword ? (
                    <EyeOffIcon size={17} />
                  ) : (
                    <EyeIcon size={17} />
                  )}
                </button>
              </div>
            </div>

            <div className="flex items-center justify-between gap-3">
              <label className="inline-flex cursor-pointer select-none items-center gap-2 text-[13px] text-ink-secondary">
                <input
                  type="checkbox"
                  className="h-[15px] w-[15px] cursor-pointer accent-accent"
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  disabled={loading}
                />
                <span>Keep me signed in</span>
              </label>
              <span className="mono text-[11px] text-ink-muted">
                /auth-service
              </span>
            </div>

            <button
              type="submit"
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border-none bg-accent text-sm font-medium text-white shadow-[var(--shadow-xs)] transition-[background-color,transform,opacity] hover:not-disabled:bg-accent-hover active:not-disabled:translate-y-[0.5px] disabled:cursor-not-allowed disabled:opacity-65"
              disabled={loading}
            >
              {loading ? (
                <>
                  <span className="spinner" />
                  <span>Signing in…</span>
                </>
              ) : (
                <span>Sign in</span>
              )}
            </button>
          </form>

          <div className="my-[22px] flex items-center gap-3 text-xs text-ink-muted before:h-px before:flex-1 before:bg-border-subtle before:content-[''] after:h-px after:flex-1 after:bg-border-subtle after:content-['']">
            or explore without backend
          </div>

          <button
            type="button"
            className="inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-[10px] border border-border-default bg-surface-subtle text-[13.5px] font-medium text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
            onClick={handleDemoLogin}
            disabled={loading}
          >
            Preview with Demo Accounts
          </button>
          <p className="mt-2.5 text-center text-xs leading-normal text-ink-muted">
            Loads sample double-entry accounts locally so you can test creating,
            editing, filtering, and inspecting balances immediately.
          </p>
        </div>
      </main>
    </div>
  );
}
