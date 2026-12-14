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
import styles from "../app/accounts/accounts.module.css";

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
      <main
        style={{
          minHeight: "100vh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: "10px",
          fontSize: "13px",
          color: "var(--text-muted)",
        }}
      >
        <span className="spinner" />
        <span>Verifying session…</span>
      </main>
    );
  }

  return (
    <div className={styles.shell}>
      {sidebarOpen && (
        <div
          className={styles.sidebarBackdrop}
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`${styles.sidebar} ${sidebarOpen ? styles.sidebarOpen : ""}`}
      >
        <div className={styles.sidebarBrand}>
          <div className={styles.brandLeft}>
            <BrandMark size={28} />
            <span className={styles.brandTitle}>FinLedger</span>
          </div>
          <button
            type="button"
            className={styles.mobileCloseBtn}
            onClick={() => setSidebarOpen(false)}
            aria-label="Close navigation"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className={styles.navSectionLabel}>Workspace</div>
        <nav className={styles.navList} aria-label="Primary navigation">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const active =
              pathname === href || pathname.startsWith(`${href}/`);
            return (
              <Link
                key={href}
                href={href}
                className={`${styles.navItem} ${
                  active ? styles.navItemActive : ""
                }`}
                onClick={() => setSidebarOpen(false)}
              >
                <span className={styles.navItemLeft}>
                  <Icon size={17} />
                  <span>{label}</span>
                </span>
              </Link>
            );
          })}
        </nav>

        <div className={styles.sidebarFooter}>
          <div
            className={`${styles.modeBadge} ${
              demoMode ? styles.modeDemo : styles.modeLive
            }`}
          >
            <span className={styles.modeDot} />
            <span>
              {demoMode ? "Demo Mode (Local)" : "Connected to Gateway"}
            </span>
          </div>

          <div className={styles.userCard}>
            <div className={styles.avatar}>
              {getInitials(user?.name || user?.username)}
            </div>
            <div className={styles.userMeta}>
              <div className={styles.userName}>
                {user?.name || user?.username || "Account Owner"}
              </div>
              <div className={styles.userEmail}>
                {user?.email || `@${user?.username || "user"}`}
              </div>
            </div>
          </div>

          <button
            type="button"
            className={styles.signOutBtn}
            onClick={handleSignOut}
          >
            <LogOutIcon size={15} />
            <span>Sign out</span>
          </button>
        </div>
      </aside>

      <div style={{ minWidth: 0 }}>
        <header className={styles.mobileHeader}>
          <button
            type="button"
            className={styles.mobileMenuBtn}
            onClick={() => setSidebarOpen(true)}
            aria-label="Open menu"
          >
            <MenuIcon size={19} />
          </button>
          <div className={styles.brandLeft}>
            <BrandMark size={24} />
            <span className={styles.brandTitle}>FinLedger</span>
          </div>
          {mobileAction ?? <div style={{ width: 36 }} />}
        </header>

        <main className={styles.main}>{children}</main>
      </div>
    </div>
  );
}
