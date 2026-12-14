"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ACCOUNT_TYPE_META,
  ACCOUNT_TYPES,
  type Account,
  type AccountBalance,
  type AccountType,
  type Category,
  type CreateAccountBody,
  type PaginationMeta,
  type UpdateAccountBody,
} from "../../lib/types";
import { accountApi, ApiClientError, categoryApi } from "../../lib/api";
import { formatDate, formatMoney, shortenId } from "../../lib/format";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { AccountFormModal } from "../../components/AccountFormModal";
import { AccountBalanceDrawer } from "../../components/AccountBalanceDrawer";
import { DeleteAccountModal } from "../../components/DeleteAccountModal";
import {
  AlertCircleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  EditIcon,
  PlusIcon,
  RefreshIcon,
  ScaleIcon,
  SearchIcon,
  TrashIcon,
  WalletIcon,
} from "../../components/icons";
import styles from "./accounts.module.css";

interface ToastItem {
  id: number;
  message: string;
  tone: "default" | "error";
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  pageSize: 10,
  total: 0,
  totalPages: 1,
};

export default function AccountsPage() {
  const router = useRouter();

  const [shellReady, setShellReady] = useState(false);

  const [accounts, setAccounts] = useState<Account[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [pagination, setPagination] =
    useState<PaginationMeta>(DEFAULT_PAGINATION);
  const [balances, setBalances] = useState<Record<string, AccountBalance>>({});
  const [loadingBalances, setLoadingBalances] = useState<
    Record<string, boolean>
  >({});

  const [typeFilter, setTypeFilter] = useState<AccountType | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [inspectingAccount, setInspectingAccount] = useState<Account | null>(
    null,
  );
  const [deletingAccount, setDeletingAccount] = useState<Account | null>(null);

  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (message: string, tone: "default" | "error" = "default") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  const handleShellReady = useCallback(() => {
    setShellReady(true);
  }, []);

  const fetchBalanceForAccount = useCallback(async (accountId: string) => {
    setLoadingBalances((prev) => ({ ...prev, [accountId]: true }));
    try {
      const data = await accountApi.getBalance(accountId);
      setBalances((prev) => ({ ...prev, [accountId]: data }));
    } catch {
      // Ignore individual balance load failure so table remains usable
    } finally {
      setLoadingBalances((prev) => ({ ...prev, [accountId]: false }));
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [res, catRes] = await Promise.all([
        accountApi.list({
          page,
          pageSize,
          ...(typeFilter !== "all" ? { type: typeFilter } : {}),
        }),
        categoryApi
          .list({ page: 1, pageSize: 100 })
          .catch(() => ({ data: [] as Category[], pagination: DEFAULT_PAGINATION })),
      ]);

      setAccounts(res.data);
      setPagination(res.pagination);
      setCategories(catRes.data);

      await Promise.allSettled(
        res.data.map((acc) => fetchBalanceForAccount(acc.id)),
      );
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        router.replace("/login");
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load accounts. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, typeFilter, fetchBalanceForAccount, router]);

  useEffect(() => {
    if (!shellReady) return;
    void loadAccounts();
  }, [shellReady, loadAccounts]);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const filteredAccounts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return accounts;
    return accounts.filter((acc) => {
      const catName = categoryById.get(acc.categoryId)?.name ?? "";
      return (
        acc.name.toLowerCase().includes(q) ||
        (acc.description ?? "").toLowerCase().includes(q) ||
        (acc.categoryId ?? "").toLowerCase().includes(q) ||
        catName.toLowerCase().includes(q) ||
        acc.type.toLowerCase().includes(q)
      );
    });
  }, [accounts, categoryById, searchQuery]);

  const suggestedCategoryIds = useMemo(() => {
    const unique = new Set<string>();
    for (const acc of accounts) {
      if (acc.categoryId) unique.add(acc.categoryId);
    }
    return Array.from(unique);
  }, [accounts]);

  const summary = useMemo(() => {
    let totalAssets = 0;
    let totalLiabilities = 0;

    for (const acc of accounts) {
      const bal = Number(balances[acc.id]?.balance ?? 0);
      if (Number.isNaN(bal)) continue;
      if (acc.type === "asset") totalAssets += bal;
      if (acc.type === "liability") totalLiabilities += bal;
    }

    return {
      totalAssets,
      totalLiabilities,
      netPosition: totalAssets - totalLiabilities,
    };
  }, [accounts, balances]);

  async function handleSaveAccount(
    payload: CreateAccountBody | UpdateAccountBody,
    editingId?: string,
  ) {
    if (editingId) {
      const updated = await accountApi.update(editingId, payload);
      setAccounts((prev) =>
        prev.map((item) => (item.id === editingId ? updated : item)),
      );
      if (inspectingAccount?.id === editingId) {
        setInspectingAccount(updated);
      }
      pushToast(`Updated "${updated.name}"`);
      void fetchBalanceForAccount(editingId);
    } else {
      await accountApi.create(payload as CreateAccountBody);
      pushToast(`Created "${payload.name}"`);
      setPage(1);
      await loadAccounts();
    }
  }

  async function handleDeleteAccount(account: Account) {
    try {
      await accountApi.remove(account.id);
      pushToast(`Deleted "${account.name}"`);
      if (inspectingAccount?.id === account.id) {
        setInspectingAccount(null);
      }
      await loadAccounts();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to delete account",
        "error",
      );
    }
  }

  function handleCopy(value: string, label: string) {
    if (!value) return;
    navigator.clipboard
      ?.writeText(value)
      .then(() => pushToast(`${label} copied to clipboard`))
      .catch(() => pushToast(`Unable to copy ${label}`, "error"));
  }

  function handleTypeFilterChange(next: AccountType | "all") {
    setTypeFilter(next);
    setPage(1);
  }

  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const endItem = Math.min(
    pagination.page * pagination.pageSize,
    pagination.total,
  );

  return (
    <WorkspaceShell
      onReady={handleShellReady}
      mobileAction={
        <button
          type="button"
          className={styles.primaryBtn}
          style={{ height: 34, padding: "0 11px", fontSize: 12.5 }}
          onClick={() => {
            setEditingAccount(null);
            setFormOpen(true);
          }}
        >
          <PlusIcon size={14} />
          <span>New</span>
        </button>
      }
    >
      <header className={styles.pageHeader}>
        <div>
          <h1 className={styles.pageTitle}>Chart of Accounts</h1>
          <p className={styles.pageSubtitle}>
            Manage your ledger accounts, classifications, and real-time
            double-entry balances.
          </p>
        </div>

        <div className={styles.headerActions}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => void loadAccounts()}
            disabled={loading}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={styles.primaryBtn}
            onClick={() => {
              setEditingAccount(null);
              setFormOpen(true);
            }}
          >
            <PlusIcon size={15} />
            <span>New Account</span>
          </button>
        </div>
      </header>

      {/* Summary KPI Row */}
      <section className={styles.kpiGrid} aria-label="Account summary">
        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Total Accounts</div>
          <div className={`${styles.kpiValue} mono`}>{pagination.total}</div>
          <div className={styles.kpiHint}>
            {typeFilter === "all"
              ? "Across all 5 account types"
              : `Filtered by ${ACCOUNT_TYPE_META[typeFilter].pluralLabel}`}
          </div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Assets (Loaded)</div>
          <div
            className={`${styles.kpiValue} ${styles.kpiValuePositive} mono`}
          >
            {formatMoney(summary.totalAssets)}
          </div>
          <div className={styles.kpiHint}>Debit-normal accounts</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Liabilities (Loaded)</div>
          <div
            className={`${styles.kpiValue} ${styles.kpiValueNegative} mono`}
          >
            {formatMoney(summary.totalLiabilities)}
          </div>
          <div className={styles.kpiHint}>Credit-normal obligations</div>
        </div>

        <div className={styles.kpiCard}>
          <div className={styles.kpiLabel}>Net Position</div>
          <div
            className={`${styles.kpiValue} ${
              summary.netPosition >= 0
                ? styles.kpiValuePositive
                : styles.kpiValueNegative
            } mono`}
          >
            {formatMoney(summary.netPosition)}
          </div>
          <div className={styles.kpiHint}>Assets minus liabilities</div>
        </div>
      </section>

      {/* Accounts Table Card */}
      <section className={styles.card}>
        <div className={styles.toolbar}>
          <div
            className={styles.filterTabs}
            role="tablist"
            aria-label="Filter by account type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === "all"}
              className={`${styles.filterTab} ${
                typeFilter === "all" ? styles.filterTabActive : ""
              }`}
              onClick={() => handleTypeFilterChange("all")}
            >
              All
            </button>
            {ACCOUNT_TYPES.map((t) => (
              <button
                key={t}
                type="button"
                role="tab"
                aria-selected={typeFilter === t}
                className={`${styles.filterTab} ${
                  typeFilter === t ? styles.filterTabActive : ""
                }`}
                onClick={() => handleTypeFilterChange(t)}
              >
                {ACCOUNT_TYPE_META[t].label}
              </button>
            ))}
          </div>

          <div className={styles.searchWrap}>
            <SearchIcon size={15} className={styles.searchIcon} />
            <input
              type="search"
              className={styles.searchInput}
              placeholder="Search name, notes, category…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search accounts"
            />
          </div>
        </div>

        {error && (
          <div className={styles.errorBox} role="alert">
            <div className={styles.errorBoxLeft}>
              <AlertCircleIcon size={16} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className={styles.secondaryBtn}
              style={{ height: 30, fontSize: 12 }}
              onClick={() => void loadAccounts()}
            >
              Retry
            </button>
          </div>
        )}

        <div className={styles.tableScroll}>
          {loading ? (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th className={styles.alignRight}>Balance</th>
                  <th>Updated</th>
                  <th className={styles.alignRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 15, width: 160, marginBottom: 6 }}
                      />
                      <div
                        className="skeleton"
                        style={{ height: 12, width: 220 }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 22, width: 74, borderRadius: 99 }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 22, width: 112 }}
                      />
                    </td>
                    <td className={styles.alignRight}>
                      <div
                        className="skeleton"
                        style={{
                          height: 15,
                          width: 90,
                          marginLeft: "auto",
                        }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 13, width: 82 }}
                      />
                    </td>
                    <td className={styles.alignRight}>
                      <div
                        className="skeleton"
                        style={{
                          height: 24,
                          width: 86,
                          marginLeft: "auto",
                        }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : filteredAccounts.length === 0 ? (
            <div className={styles.emptyState}>
              <div className={styles.emptyIcon}>
                <WalletIcon size={22} />
              </div>
              <h3 className={styles.emptyTitle}>
                {searchQuery || typeFilter !== "all"
                  ? "No matching accounts"
                  : "No accounts yet"}
              </h3>
              <p className={styles.emptyDesc}>
                {searchQuery || typeFilter !== "all"
                  ? "Try clearing your search query or switching to a different account type."
                  : "Create your first asset, liability, equity, income, or expense account to begin tracking balances."}
              </p>
              {searchQuery || typeFilter !== "all" ? (
                <button
                  type="button"
                  className={styles.secondaryBtn}
                  onClick={() => {
                    setSearchQuery("");
                    handleTypeFilterChange("all");
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  className={styles.primaryBtn}
                  onClick={() => {
                    setEditingAccount(null);
                    setFormOpen(true);
                  }}
                >
                  <PlusIcon size={15} />
                  <span>Create Account</span>
                </button>
              )}
            </div>
          ) : (
            <table className={styles.table}>
              <thead>
                <tr>
                  <th>Account</th>
                  <th>Type</th>
                  <th>Category</th>
                  <th className={styles.alignRight}>Balance</th>
                  <th>Updated</th>
                  <th className={styles.alignRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredAccounts.map((acc) => {
                  const meta = ACCOUNT_TYPE_META[acc.type];
                  const bal = balances[acc.id];
                  const isBalLoading = loadingBalances[acc.id];
                  const cat = categoryById.get(acc.categoryId);

                  return (
                    <tr
                      key={acc.id}
                      className={styles.tableRow}
                      onClick={() => setInspectingAccount(acc)}
                    >
                      <td className={styles.accountCell}>
                        <div className={styles.accountName}>{acc.name}</div>
                        <div className={styles.accountDesc}>
                          {acc.description || "—"}
                        </div>
                      </td>

                      <td>
                        <span
                          className={`${styles.typeBadge} ${
                            styles[`type_${acc.type}`]
                          }`}
                        >
                          <span className={styles.typeDot} />
                          {meta.label}
                        </span>
                      </td>

                      <td onClick={(e) => e.stopPropagation()}>
                        {acc.categoryId ? (
                          <button
                            type="button"
                            className={`${styles.idPill} ${cat ? "" : "mono"}`}
                            onClick={() =>
                              handleCopy(acc.categoryId, "Category ID")
                            }
                            title={`Copy Category ID: ${acc.categoryId}`}
                          >
                            <span>
                              {cat ? cat.name : shortenId(acc.categoryId)}
                            </span>
                            <CopyIcon size={12} />
                          </button>
                        ) : (
                          <span className={styles.dateCell}>—</span>
                        )}
                      </td>

                      <td className={styles.alignRight}>
                        {isBalLoading && !bal ? (
                          <div
                            className="skeleton"
                            style={{
                              height: 15,
                              width: 84,
                              marginLeft: "auto",
                            }}
                          />
                        ) : bal ? (
                          <>
                            <div className={`${styles.balanceValue} mono`}>
                              {formatMoney(bal.balance)}
                            </div>
                            <div className={`${styles.balanceSub} mono`}>
                              D {formatMoney(bal.totalDebit)} · C{" "}
                              {formatMoney(bal.totalCredit)}
                            </div>
                          </>
                        ) : (
                          <span className={styles.dateCell}>—</span>
                        )}
                      </td>

                      <td className={`${styles.dateCell} tabular`}>
                        {formatDate(acc.updatedAt)}
                      </td>

                      <td
                        className={styles.alignRight}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className={styles.rowActions}>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            title="Inspect balance"
                            aria-label={`Inspect balance for ${acc.name}`}
                            onClick={() => setInspectingAccount(acc)}
                          >
                            <ScaleIcon size={15} />
                          </button>
                          <button
                            type="button"
                            className={styles.iconBtn}
                            title="Edit account"
                            aria-label={`Edit ${acc.name}`}
                            onClick={() => {
                              setEditingAccount(acc);
                              setFormOpen(true);
                            }}
                          >
                            <EditIcon size={15} />
                          </button>
                          <button
                            type="button"
                            className={`${styles.iconBtn} ${styles.iconBtnDanger}`}
                            title="Delete account"
                            aria-label={`Delete ${acc.name}`}
                            onClick={() => setDeletingAccount(acc)}
                          >
                            <TrashIcon size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className={styles.paginationBar}>
          <span className="tabular">
            Showing{" "}
            <strong>
              {startItem}–{endItem}
            </strong>{" "}
            of <strong>{pagination.total}</strong> accounts
          </span>

          <div className={styles.paginationControls}>
            <label
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <span>Rows</span>
              <select
                className={styles.pageSizeSelect}
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={10}>10</option>
                <option value={20}>20</option>
                <option value={50}>50</option>
              </select>
            </label>

            <span className="tabular">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>

            <div className={styles.pageBtnGroup}>
              <button
                type="button"
                className={styles.pageBtn}
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeftIcon size={15} />
              </button>
              <button
                type="button"
                className={styles.pageBtn}
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
              >
                <ChevronRightIcon size={15} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <AccountFormModal
        open={formOpen}
        account={editingAccount}
        categories={categories}
        suggestedCategoryIds={suggestedCategoryIds}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveAccount}
      />

      <AccountBalanceDrawer
        account={inspectingAccount}
        balance={inspectingAccount ? balances[inspectingAccount.id] : undefined}
        loadingBalance={
          inspectingAccount
            ? Boolean(loadingBalances[inspectingAccount.id])
            : false
        }
        onClose={() => setInspectingAccount(null)}
        onRefreshBalance={(id) => void fetchBalanceForAccount(id)}
        onEdit={(acc) => {
          setEditingAccount(acc);
          setFormOpen(true);
        }}
        onDelete={(acc) => setDeletingAccount(acc)}
        onCopy={handleCopy}
      />

      <DeleteAccountModal
        account={deletingAccount}
        onClose={() => setDeletingAccount(null)}
        onConfirm={handleDeleteAccount}
      />

      {toasts.length > 0 && (
        <div className={styles.toastStack} role="status" aria-live="polite">
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`${styles.toast} ${
                toast.tone === "error" ? styles.toastError : ""
              }`}
            >
              {toast.tone === "error" ? (
                <AlertCircleIcon size={15} />
              ) : (
                <CheckIcon size={15} />
              )}
              <span>{toast.message}</span>
            </div>
          ))}
        </div>
      )}
    </WorkspaceShell>
  );
}
