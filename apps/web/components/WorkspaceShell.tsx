"use client";

import { useState, type ReactNode } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../lib/auth";
import { resetDemoData } from "../lib/demo-data";
import { getInitials } from "../lib/format";
import { useLogoutMutation, useUserProfileQuery } from "../lib/queries";
import { ClientRedirect } from "./ClientRedirect";
import {
  ArrowLeftRightIcon,
  BrandMark,
  CloseIcon,
  LogOutIcon,
  MenuIcon,
  RefreshIcon,
  TagIcon,
  WalletIcon,
} from "./icons";

interface WorkspaceShellProps {
  children: ReactNode;
  mobileAction?: ReactNode;
}

const NAV_ITEMS = [
  { href: "/accounts", label: "Accounts", icon: WalletIcon },
  { href: "/transactions", label: "Transactions", icon: ArrowLeftRightIcon },
  { href: "/categories", label: "Categories", icon: TagIcon },
] as const;

export function WorkspaceShell({
  children,
  mobileAction,
}: WorkspaceShellProps) {
  const router = useRouter();
  const pathname = usePathname();
  const queryClient = useQueryClient();

  const session = useSession();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const profileQuery = useUserProfileQuery(Boolean(session));
  const logoutMutation = useLogoutMutation();

  function attachMobileBackdropEsc(node: HTMLDivElement | null) {
    if (!node) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") setSidebarOpen(false);
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }

  async function handleSignOut() {
    await logoutMutation.mutateAsync();
    router.replace("/login");
  }

  async function handleResetDemo() {
    resetDemoData();
    await queryClient.invalidateQueries();
  }

  if (session === undefined) {
    return (
      <main className="flex min-h-screen items-center justify-center gap-2.5 bg-canvas text-[13.5px] text-ink-muted">
        <span className="spinner" />
        <span>Verifying session…</span>
      </main>
    );
  }

  if (session === null) {
    return (
      <main className="flex min-h-screen items-center justify-center gap-2.5 bg-canvas text-[13.5px] text-ink-muted">
        <ClientRedirect to="/login" />
        <span className="spinner" />
        <span>Redirecting to sign in…</span>
      </main>
    );
  }

  const demoMode = session.isDemo;
  const user = profileQuery.data ?? session.user;

  return (
    <div className="grid min-h-screen grid-cols-1 bg-canvas md:grid-cols-[248px_minmax(0,1fr)]">
      {sidebarOpen && (
        <div
          ref={attachMobileBackdropEsc}
          className="fixed inset-0 z-25 bg-[#141918]/38 backdrop-blur-[1px] md:hidden"
          onClick={() => setSidebarOpen(false)}
          aria-hidden="true"
        />
      )}

      <aside
        aria-label="Workspace sidebar"
        className={`fixed bottom-0 left-0 top-0 z-30 flex h-screen w-[264px] flex-col border-r border-border-subtle bg-surface px-3.5 py-5 shadow-[var(--shadow-lg)] transition-transform duration-200 md:sticky md:top-0 md:w-auto md:translate-x-0 md:shadow-none ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="mb-5 flex items-center justify-between border-b border-border-subtle px-2 pb-4">
          <Link
            href="/accounts"
            className="flex items-center gap-2.5 rounded-[8px] focus-visible:outline-offset-4"
            onClick={() => setSidebarOpen(false)}
          >
            <BrandMark size={28} />
            <span className="text-[16px] font-semibold tracking-[-0.02em] text-ink-primary">
              FinLedger
            </span>
          </Link>
          <button
            type="button"
            className="inline-flex h-8 w-8 items-center justify-center rounded-[8px] text-ink-muted transition-colors hover:bg-surface-hover hover:text-ink-primary md:hidden"
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <nav className="flex flex-col gap-1" aria-label="Primary navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                aria-current={active ? "page" : undefined}
                className={`flex w-full items-center gap-2.5 rounded-[10px] px-3 py-2.5 text-[14px] font-medium transition-colors ${
                  active
                    ? "bg-accent-soft text-accent"
                    : "text-ink-secondary hover:bg-surface-hover hover:text-ink-primary"
                }`}
                onClick={() => setSidebarOpen(false)}
              >
                <Icon size={17} />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto flex flex-col gap-2.5 border-t border-border-subtle pt-4">
          <div
            className={`flex items-center justify-between gap-2 rounded-[10px] border px-2.5 py-2 text-[12px] font-medium ${
              demoMode
                ? "border-warning-border bg-warning-soft text-warning"
                : "border-success-border bg-success-soft text-success"
            }`}
          >
            <span className="flex items-center gap-2">
              <span className="h-[7px] w-[7px] shrink-0 rounded-full bg-current" />
              <span>{demoMode ? "Sample data (Local)" : "Gateway connected"}</span>
            </span>
            {demoMode && (
              <button
                type="button"
                className="inline-flex h-6 items-center gap-1 rounded-[6px] px-1.5 text-[11.5px] font-medium text-warning transition-colors hover:bg-black/5"
                onClick={() => void handleResetDemo()}
                title="Reset local sample ledger"
              >
                <RefreshIcon size={12} />
                <span>Reset</span>
              </button>
            )}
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
            className="inline-flex h-9 w-full items-center justify-center gap-2 rounded-[10px] border border-border-default bg-surface text-[13px] font-medium text-ink-secondary transition-colors hover:border-danger-border hover:bg-danger-soft hover:text-danger disabled:opacity-55"
            onClick={() => void handleSignOut()}
            disabled={logoutMutation.isPending}
          >
            <LogOutIcon size={15} />
            <span>{logoutMutation.isPending ? "Signing out…" : "Sign out"}</span>
          </button>
        </div>
      </aside>

      <div className="min-w-0">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-border-subtle bg-surface/95 px-4 py-3 backdrop-blur-sm md:hidden">
          <button
            type="button"
            className="inline-flex h-9 w-9 items-center justify-center rounded-[10px] border border-border-subtle bg-surface text-ink-primary transition-colors hover:bg-surface-hover"
            onClick={() => setSidebarOpen(true)}
            aria-label="Open navigation menu"
            aria-expanded={sidebarOpen}
          >
            <MenuIcon size={19} />
          </button>
          <Link href="/accounts" className="flex items-center gap-2">
            <BrandMark size={24} />
            <span className="text-[15px] font-semibold tracking-[-0.02em] text-ink-primary">
              FinLedger
            </span>
          </Link>
          {mobileAction ?? <div className="w-9" />}
        </header>

        <main className="mx-auto w-full max-w-[1280px] min-w-0 px-4 pb-10 pt-5 md:px-8 md:pb-12 md:pt-7">
          {children}
        </main>
      </div>
    </div>
  );
}
