"use client";

import { useEffect, useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { authApi, userApi } from "../lib/api";
import { getSession, isDemoSession } from "../lib/auth";
import { getInitials } from "../lib/format";
import type { UserProfile } from "../lib/types";
import {
  ArrowLeftRightIcon,
  BrandMark,
  CloseIcon,
  LogOutIcon,
  MenuIcon,
  TagIcon,
  WalletIcon,
} from "./icons";

interface WorkspaceShellProps {
  children: ReactNode;
  mobileAction?: ReactNode;
  onReady?: () => void;
}

const NAV_ITEMS = [
  { href: "/accounts", label: "Accounts", icon: WalletIcon },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRightIcon },
  { href: "/categories", label: "Categories", icon: TagIcon },
] as const;

export function WorkspaceShell({
  children,
  mobileAction,
  onReady,
}: WorkspaceShellProps) {
  const router = useRouter();
  const pathname = usePathname();

  const [ready, setReady] = useState(false);
  const [demoMode, setDemoMode] = useState(false);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace("/login");
      return;
    }

    setDemoMode(isDemoSession());
    setUser(session.user);
    setReady(true);
    onReady?.();

    userApi
      .getProfile()
      .then((profile) => {
        if (profile) setUser(profile);
      })
      .catch(() => null);
  }, [router, onReady]);

  async function handleSignOut() {
    await authApi.logout();
    router.replace("/login");
  }

  if (!ready) {
    return (
      <main className="flex min-h-screen items-center justify-center gap-2.5 text-[13px] text-ink-muted">
        <span className="spinner" />
        <span>Verifying session…</span>
      </main>
    );
  }

  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas md:grid-cols-[256px_minmax(0,1fr)]">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-25 bg-slate-900/42 md:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed bottom-0 left-0 top-0 z-30 flex h-screen w-[268px] flex-col border-r border-border-subtle bg-surface px-3.5 py-5 shadow-[var(--shadow-lg)] transition-transform duration-200 md:sticky md:top-0 md:w-auto md:translate-x-0 md:shadow-none ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-4 flex items-center justify-between border-b border-border-subtle px-2.5 pb-[18px] pt-1">
          <div className="flex items-center gap-2.5">
            <BrandMark size={28} />
            <span className="text-base font-semibold tracking-[-0.02em] text-ink-primary">
              FinLedger
            </span>
          </div>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[6px] border-none bg-transparent text-ink-muted md:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="px-2.5 pb-2 pt-1 text-[11px] font-semibold uppercase tracking-[0.06em] text-ink-muted">
          Workspace
        </div>
        <nav className="flex flex-col gap-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`flex w-full items-center justify-between gap-2.5 rounded-[10px] px-[11px] py-[9px] text-left text-[13.5px] font-medium transition-colors ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "bg-transparent text-ink-secondary hover:bg-surface-hover hover:text-ink-primary"
                }`}
                onClick={() => setSidebarOpen(false)}
              >
                <span className="flex items-center gap-2.5">
                  <Icon size={17} />
                  <span>{label}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5 border-t border-border-subtle pt-3.5">
          <div
            className={`flex items-center gap-2 rounded-[10px] border px-2.5 py-2 text-xs font-medium ${
              demoMode
                ? "border-warning-border bg-warning-soft text-[#92400e]"
                : "border-success-border bg-success-soft text-[#065f46]"
            }`}
          >
            <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-current" />
            <span>
              {demoMode ? "Demo Mode (Local)" : "Connected to Gateway"}
            </span>
          </div>

          <div className="flex items-center gap-2.5 rounded-[10px] border border-border-subtle bg-surface-subtle px-2.5 py-2">
            <div className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-full bg-dark text-xs font-semibold text-white">
              {getInitials(user?.name || user?.username)}
            </div>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[13px] font-semibold text-ink-primary">
                {user?.name || user?.username || "Account Owner"}
              </div>
              <div className="truncate text-[11.5px] text-ink-muted">
                {user?.email || `@${user?.username || "user"}`}
              </div>
            </div>
          </div>

          <button
            type="button"
            className="inline-flex h-9 w-full items-center justify-center gap-[7px] rounded-[10px] border border-border-default bg-surface text-[13px] font-medium text-ink-secondary transition-colors hover:border-danger-border hover:bg-danger-soft hover:text-danger"
            onClick={handleSignOut}
          >
            <LogOutIcon size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="flex items-center justify-between border-b border-border-subtle bg-surface px-4 py-3 md:hidden">
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border-subtle bg-transparent text-ink-primary"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <MenuIcon size={19} />
          </button>
          <div className="flex items-center gap-2.5">
            <BrandMark size={24} />
            <span className="text-base font-semibold tracking-[-0.02em] text-ink-primary">
              FinLedger
            </span>
          </div>
          {mobileAction ?? <div className="w-9" />}
        </header>

        <main className="mx-auto w-full max-w-[1320px] min-w-0 px-4 pb-10 pt-5 md:px-[34px] md:pb-12 md:pt-7">
          {children}
        </main>
      </div>
    </div>
  );
}
