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
import styles from "./login.module.css";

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
    <div className={styles.page}>
      <aside className={styles.showcase}>
        <div className={styles.brandRow}>
          <BrandMark size={32} />
          <span className={styles.brandName}>FinLedger</span>
          <span className={styles.brandTag}>Double-Entry</span>
        </div>

        <div className={styles.heroBlock}>
          <div className={styles.heroEyebrow}>
            <span>Personal Finance Workspace</span>
          </div>
          <h1 className={styles.heroTitle}>
            Every account, balanced to the cent.
          </h1>
          <p className={styles.heroSubtitle}>
            Organize your assets, liabilities, equity, income, and expenses in a
            structured chart of accounts backed by strict double-entry
            bookkeeping.
          </p>

          <div className={styles.ledgerCard}>
            <div className={styles.ledgerHeader}>
              <span className={styles.ledgerTitle}>Net Position Snapshot</span>
              <span className={styles.balancedPill}>
                <CheckIcon size={12} />
                Ledger Balanced
              </span>
            </div>
            <div className={`${styles.netWorthValue} mono`}>$89,474.10</div>
            <div className={styles.equationGrid}>
              <div className={styles.eqItem}>
                <span className={styles.eqLabel}>Assets</span>
                <span className={`${styles.eqValue} ${styles.eqAsset} mono`}>
                  $103,739.50
                </span>
              </div>
              <div className={styles.eqItem}>
                <span className={styles.eqLabel}>Liabilities</span>
                <span
                  className={`${styles.eqValue} ${styles.eqLiability} mono`}
                >
                  $14,265.40
                </span>
              </div>
              <div className={styles.eqItem}>
                <span className={styles.eqLabel}>Equity</span>
                <span className={`${styles.eqValue} ${styles.eqEquity} mono`}>
                  $75,000.00
                </span>
              </div>
            </div>
          </div>
        </div>

        <div className={styles.showcaseFooter}>
          <span className={styles.securityNote}>
            <ShieldCheckIcon size={15} />
            JWT &amp; Redis session protection via API Gateway
          </span>
          <span className="mono">v1.0</span>
        </div>
      </aside>

      <main className={styles.formPane}>
        <div className={styles.formContainer}>
          <div className={styles.mobileBrand}>
            <BrandMark size={30} />
            <span className={styles.mobileBrandName}>FinLedger</span>
          </div>

          <header className={styles.formHeader}>
            <h2 className={styles.formTitle}>Sign in to your account</h2>
            <p className={styles.formSubtitle}>
              Enter your credentials to access your chart of accounts and
              balances.
            </p>
          </header>

          {error && (
            <div className={styles.errorBanner} role="alert">
              <AlertCircleIcon size={16} />
              <span>{error}</span>
            </div>
          )}

          <form className={styles.form} onSubmit={handleSubmit} noValidate>
            <div className={styles.field}>
              <label className={styles.label} htmlFor="username">
                Username
              </label>
              <div className={styles.inputWrap}>
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  autoFocus
                  placeholder="Enter your username"
                  className={styles.input}
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  disabled={loading}
                />
              </div>
            </div>

            <div className={styles.field}>
              <label className={styles.label} htmlFor="password">
                Password
              </label>
              <div className={styles.inputWrap}>
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className={`${styles.input} ${styles.inputWithButton}`}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  disabled={loading}
                />
                <button
                  type="button"
                  className={styles.togglePassword}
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

            <div className={styles.formMeta}>
              <label className={styles.checkboxLabel}>
                <input
                  type="checkbox"
                  className={styles.checkbox}
                  checked={remember}
                  onChange={(e) => setRemember(e.target.checked)}
                  disabled={loading}
                />
                <span>Keep me signed in</span>
              </label>
              <span className={`${styles.endpointHint} mono`}>
                /auth-service
              </span>
            </div>

            <button
              type="submit"
              className={styles.submitBtn}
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

          <div className={styles.divider}>or explore without backend</div>

          <button
            type="button"
            className={styles.demoBtn}
            onClick={handleDemoLogin}
            disabled={loading}
          >
            Preview with Demo Accounts
          </button>
          <p className={styles.demoHelper}>
            Loads sample double-entry accounts locally so you can test creating,
            editing, filtering, and inspecting balances immediately.
          </p>
        </div>
      </main>
    </div>
  );
}
