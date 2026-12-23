"use client";

import { useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "../../lib/api";
import { enterDemoSession, useSession } from "../../lib/auth";
import { useLoginMutation } from "../../lib/queries";
import { ClientRedirect } from "../../components/ClientRedirect";
import {
  AlertCircleIcon,
  BrandMark,
  EyeIcon,
  EyeOffIcon,
  ShieldCheckIcon,
} from "../../components/icons";

const SAMPLE_PREVIEW_ROWS = [
  {
    label: "Assets",
    detail: "Checking, savings, ETF brokerage",
    amount: "$103,739.50",
    tone: "text-[#8dd5be]",
  },
  {
    label: "Liabilities",
    detail: "Credit card, auto loan",
    amount: "−$14,265.40",
    tone: "text-[#f3a69e]",
  },
  {
    label: "Owner equity",
    detail: "Opening ledger balance",
    amount: "$75,000.00",
    tone: "text-[#a9c8e6]",
  },
] as const;

export default function LoginPage() {
  const router = useRouter();
  const queryClient = useQueryClient();
  const session = useSession();
  const loginMutation = useLoginMutation();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(true);
  const [validationError, setValidationError] = useState<string | null>(null);

  if (session) {
    return (
      <main className="flex min-h-screen items-center justify-center gap-2.5 bg-canvas text-[13.5px] text-ink-muted">
        <ClientRedirect to="/accounts" />
        <span className="spinner" />
        <span>Opening workspace…</span>
      </main>
    );
  }

  const loading = loginMutation.isPending;
  const mutationError = loginMutation.error
    ? loginMutation.error instanceof ApiClientError
      ? loginMutation.error.message
      : "Unable to sign in right now. Check your connection and try again."
    : null;
  const error = validationError ?? mutationError;

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setValidationError(null);
    loginMutation.reset();

    const trimmedUsername = username.trim();
    if (!trimmedUsername || !password) {
      setValidationError("Enter both your username and password to continue.");
      return;
    }

    try {
      await loginMutation.mutateAsync({
        username: trimmedUsername,
        password,
        remember,
      });
      router.replace("/accounts");
    } catch {
      // Error surfaced via loginMutation.error
    }
  }

  function handleDemoLogin() {
    queryClient.clear();
    enterDemoSession();
    router.replace("/accounts");
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas lg:grid-cols-[1.06fr_1fr]">
      <aside className="hidden flex-col justify-between bg-dark px-12 py-11 text-ink-inverse lg:flex">
        <div className="flex items-center gap-2.5">
          <BrandMark size={30} />
          <span className="text-[17px] font-semibold tracking-[-0.02em] text-white">
            FinLedger
          </span>
        </div>

        <div className="my-auto max-w-[460px] py-8">
          <h1 className="mb-4 text-[clamp(30px,3vw,40px)] font-semibold leading-[1.15] tracking-[-0.03em] text-white">
            Double-entry personal finance, balanced to the cent.
          </h1>
          <p className="mb-8 text-[15px] leading-[1.6] text-[#b4bdb9]">
            Track accounts, post balanced debit and credit journal entries, and
            organize your ledger with hierarchical categories.
          </p>

          <section
            aria-label="Sample ledger preview"
            className="rounded-[14px] border border-white/10 bg-dark-elevated p-5"
          >
            <div className="mb-3 flex items-baseline justify-between gap-2">
              <span className="text-[12.5px] font-medium text-[#9da7a3]">
                Sample ledger preview
              </span>
              <span className="text-[12px] text-[#8dd5be]">
                Debits = Credits
              </span>
            </div>

            <div className="mb-1 text-[12px] text-[#9da7a3]">
              Net position (Assets − Liabilities)
            </div>
            <div className="tabular mb-5 text-[30px] font-semibold tracking-[-0.03em] text-white">
              $89,474.10
            </div>

            <div className="divide-y divide-white/8 border-t border-white/10">
              {SAMPLE_PREVIEW_ROWS.map((row) => (
                <div
                  key={row.label}
                  className="flex items-baseline justify-between gap-4 py-2.5"
                >
                  <div>
                    <div className="text-[13px] font-medium text-[#e9eeec]">
                      {row.label}
                    </div>
                    <div className="text-[12px] text-[#8f9995]">{row.detail}</div>
                  </div>
                  <span
                    className={`tabular text-[13.5px] font-semibold ${row.tone}`}
                  >
                    {row.amount}
                  </span>
                </div>
              ))}
            </div>
          </section>
        </div>

        <div className="flex items-center gap-2 border-t border-white/10 pt-5 text-[12.5px] text-[#949f9b]">
          <ShieldCheckIcon size={15} />
          <span>Sessions are authenticated through your local API gateway.</span>
        </div>
      </aside>

      <main className="flex flex-col items-center justify-center bg-surface px-6 py-10 sm:px-8">
        <div className="w-full max-w-[392px]">
          <div className="mb-8 flex items-center gap-2.5 lg:hidden">
            <BrandMark size={28} />
            <span className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary">
              FinLedger
            </span>
          </div>

          <header className="mb-7">
            <h2 className="mb-1.5 text-[25px] font-semibold tracking-[-0.025em] text-ink-primary">
              Sign in to FinLedger
            </h2>
            <p className="text-[14px] leading-relaxed text-ink-muted">
              Enter your workspace credentials to manage accounts and journal
              entries.
            </p>
          </header>

          {error && (
            <div
              id="login-error"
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
              <input
                id="username"
                name="username"
                type="text"
                autoComplete="username"
                autoFocus
                placeholder="Enter your username"
                aria-invalid={Boolean(error && !username.trim())}
                aria-describedby={error ? "login-error" : undefined}
                className="h-11 w-full rounded-[10px] border border-border-default bg-surface px-3.5 text-[14px] text-ink-primary transition-[border-color,box-shadow] placeholder:text-ink-muted/75 hover:border-border-strong focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none disabled:bg-surface-subtle"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                disabled={loading}
              />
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
                  aria-invalid={Boolean(error && !password)}
                  aria-describedby={error ? "login-error" : undefined}
                  className="h-11 w-full rounded-[10px] border border-border-default bg-surface pl-3.5 pr-11 text-[14px] text-ink-primary transition-[border-color,box-shadow] placeholder:text-ink-muted/75 hover:border-border-strong focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none disabled:bg-surface-subtle"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  className="absolute right-1.5 inline-flex h-[34px] w-[34px] items-center justify-center rounded-[7px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  {showPassword ? (
                    <EyeOffIcon size={17} />
                  ) : (
                    <EyeIcon size={17} />
                  )}
                </button>
              </div>
            </div>

            <label className="inline-flex cursor-pointer select-none items-center gap-2 text-[13px] text-ink-secondary">
              <input
                type="checkbox"
                className="h-[15px] w-[15px] cursor-pointer accent-accent"
                checked={remember}
                onChange={(e) => setRemember(e.target.checked)}
                disabled={loading}
              />
              <span>Keep me signed in on this browser</span>
            </label>

            <button
              type="submit"
              className="mt-1 inline-flex h-11 w-full items-center justify-center gap-2 rounded-[10px] border border-transparent bg-accent text-[14px] font-medium text-white shadow-[var(--shadow-xs)] transition-[background-color,opacity] hover:not-disabled:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60"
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

          <div className="my-6 flex items-center gap-3 text-[12px] text-ink-muted before:h-px before:flex-1 before:bg-border-subtle before:content-[''] after:h-px after:flex-1 after:bg-border-subtle after:content-['']">
            or try with local sample data
          </div>

          <button
            type="button"
            className="inline-flex h-[42px] w-full items-center justify-center gap-2 rounded-[10px] border border-border-default bg-surface-subtle text-[13.5px] font-medium text-ink-primary transition-colors hover:border-border-strong hover:bg-surface-hover"
            onClick={handleDemoLogin}
            disabled={loading}
          >
            Open Demo Workspace
          </button>
          <p className="mt-2.5 text-center text-[12px] leading-relaxed text-ink-muted">
            Loads sample accounts, categories, and transactions in your browser
            storage without requiring a running backend.
          </p>
        </div>
      </main>
    </div>
  );
}
