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
import {
  ACCOUNT_TYPE_BADGE,
  btnIcon,
  btnIconDanger,
  btnPrimary,
  btnSecondary,
} from "../../lib/ui";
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
          .catch(() => ({
            data: [] as Category[],
            pagination: DEFAULT_PAGINATION,
          })),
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
          className={`${btnPrimary} !h-[34px] !px-[11px] !text-[12.5px]`}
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
      <header className="mb-6 flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="mb-1 text-2xl font-semibold tracking-[-0.025em] text-ink-primary">
            Chart of Accounts
          </h1>
          <p className="text-[13.5px] text-ink-muted">
            Manage your ledger accounts, classifications, and real-time
            double-entry balances.
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-start gap-2.5">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void loadAccounts()}
            disabled={loading}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={btnPrimary}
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
      <section
        className="mb-[22px] grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        aria-label="Account summary"
      >
        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Total Accounts
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-ink-primary">
            {pagination.total}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            {typeFilter === "all"
              ? "Across all 5 account types"
              : `Filtered by ${ACCOUNT_TYPE_META[typeFilter].pluralLabel}`}
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Assets (Loaded)
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-[var(--type-asset-fg)]">
            {formatMoney(summary.totalAssets)}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Debit-normal accounts
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Liabilities (Loaded)
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-[var(--type-liability-fg)]">
            {formatMoney(summary.totalLiabilities)}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Credit-normal obligations
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Net Position
          </div>
          <div
            className={`mono mb-1 text-[22px] font-semibold tracking-[-0.025em] ${
              summary.netPosition >= 0
                ? "text-[var(--type-asset-fg)]"
                : "text-[var(--type-liability-fg)]"
            }`}
          >
            {formatMoney(summary.netPosition)}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Assets minus liabilities
          </div>
        </div>
      </section>

      {/* Accounts Table Card */}
      <section className="overflow-hidden rounded-[14px] border border-border-subtle bg-surface shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-[18px] py-3.5">
          <div
            className="flex flex-wrap items-center gap-1 rounded-[10px] border border-border-subtle bg-surface-subtle p-[3px]"
            role="tablist"
            aria-label="Filter by account type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === "all"}
              className={`h-[30px] rounded-[7px] border-none px-[11px] text-[12.5px] font-medium transition-all ${
                typeFilter === "all"
                  ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                  : "bg-transparent text-ink-secondary hover:text-ink-primary"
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
                className={`h-[30px] rounded-[7px] border-none px-[11px] text-[12.5px] font-medium transition-all ${
                  typeFilter === t
                    ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                    : "bg-transparent text-ink-secondary hover:text-ink-primary"
                }`}
                onClick={() => handleTypeFilterChange(t)}
              >
                {ACCOUNT_TYPE_META[t].label}
              </button>
            ))}
          </div>

          <div className="relative w-full max-w-full md:w-[260px]">
            <SearchIcon
              size={15}
              className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              className="h-9 w-full rounded-[10px] border border-border-subtle bg-surface-subtle pl-[34px] pr-3 text-[13px] outline-none transition-[background-color,border-color,box-shadow] focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_var(--accent-primary-ring)]"
              placeholder="Search name, notes, category…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search accounts"
            />
          </div>
        </div>

        {error && (
          <div
            className="mx-[18px] my-4 flex items-center justify-between gap-3 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] text-danger"
            role="alert"
          >
            <div className="flex items-center gap-[9px]">
              <AlertCircleIcon size={16} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className={`${btnSecondary} !h-[30px] !text-xs`}
              onClick={() => void loadAccounts()}
            >
              Retry
            </button>
          </div>
        )}

        <div className="w-full overflow-x-auto">
          {loading ? (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-[0.05em] text-ink-muted">
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Account
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Type
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Category
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Balance
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Updated
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton mb-1.5 h-[15px] w-40" />
                      <div className="skeleton h-3 w-[220px]" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton h-[22px] w-[74px] !rounded-full" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton h-[22px] w-28" />
                    </td>
                    <td className="px-[18px] py-3.5 text-right align-middle">
                      <div className="skeleton ml-auto h-[15px] w-[90px]" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton h-[13px] w-[82px]" />
                    </td>
                    <td className="px-[18px] py-3.5 text-right align-middle">
                      <div className="skeleton ml-auto h-6 w-[86px]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : filteredAccounts.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
              <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-[14px] border border-border-subtle bg-surface-subtle text-ink-muted">
                <WalletIcon size={22} />
              </div>
              <h3 className="text-[15px] font-semibold text-ink-primary">
                {searchQuery || typeFilter !== "all"
                  ? "No matching accounts"
                  : "No accounts yet"}
              </h3>
              <p className="mb-2 max-w-[360px] text-[13.5px] leading-normal text-ink-muted">
                {searchQuery || typeFilter !== "all"
                  ? "Try clearing your search query or switching to a different account type."
                  : "Create your first asset, liability, equity, income, or expense account to begin tracking balances."}
              </p>
              {searchQuery || typeFilter !== "all" ? (
                <button
                  type="button"
                  className={btnSecondary}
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
                  className={btnPrimary}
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
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-[0.05em] text-ink-muted">
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Account
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Type
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Category
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Balance
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Updated
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredAccounts.map((acc) => {
                  const meta = ACCOUNT_TYPE_META[acc.type];
                  const bal = balances[acc.id];
                  const isBalLoading = loadingBalances[acc.id];
                  const cat = categoryById.get(acc.categoryId);

                  return (
                    <tr
                      key={acc.id}
                      className="cursor-pointer transition-colors hover:bg-surface-subtle"
                      onClick={() => setInspectingAccount(acc)}
                    >
                      <td className="min-w-[200px] px-[18px] py-3.5 align-middle">
                        <div className="mb-0.5 text-[13.5px] font-semibold text-ink-primary">
                          {acc.name}
                        </div>
                        <div className="max-w-[320px] truncate text-[12.5px] text-ink-muted">
                          {acc.description || "—"}
                        </div>
                      </td>

                      <td className="px-[18px] py-3.5 align-middle">
                        <span
                          className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-[9px] py-[3px] text-xs font-medium ${ACCOUNT_TYPE_BADGE[acc.type]}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {meta.label}
                        </span>
                      </td>

                      <td
                        className="px-[18px] py-3.5 align-middle"
                        onClick={(e) => e.stopPropagation()}
                      >
                        {acc.categoryId ? (
                          <button
                            type="button"
                            className={`inline-flex items-center gap-[5px] rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-[3px] text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary ${
                              cat ? "" : "mono"
                            }`}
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
                          <span className="whitespace-nowrap text-[12.5px] text-ink-muted">
                            —
                          </span>
                        )}
                      </td>

                      <td className="px-[18px] py-3.5 text-right align-middle">
                        {isBalLoading && !bal ? (
                          <div className="skeleton ml-auto h-[15px] w-[84px]" />
                        ) : bal ? (
                          <>
                            <div className="mono whitespace-nowrap text-[13.5px] font-semibold text-ink-primary">
                              {formatMoney(bal.balance)}
                            </div>
                            <div className="mono mt-0.5 whitespace-nowrap text-[11px] text-ink-muted">
                              D {formatMoney(bal.totalDebit)} · C{" "}
                              {formatMoney(bal.totalCredit)}
                            </div>
                          </>
                        ) : (
                          <span className="whitespace-nowrap text-[12.5px] text-ink-muted">
                            —
                          </span>
                        )}
                      </td>

                      <td className="tabular whitespace-nowrap px-[18px] py-3.5 align-middle text-[12.5px] text-ink-muted">
                        {formatDate(acc.updatedAt)}
                      </td>

                      <td
                        className="px-[18px] py-3.5 text-right align-middle"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            className={btnIcon}
                            title="Inspect balance"
                            aria-label={`Inspect balance for ${acc.name}`}
                            onClick={() => setInspectingAccount(acc)}
                          >
                            <ScaleIcon size={15} />
                          </button>
                          <button
                            type="button"
                            className={btnIcon}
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
                            className={btnIconDanger}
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
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle px-[18px] py-[13px] text-[12.5px] text-ink-muted">
          <span className="tabular">
            Showing{" "}
            <strong>
              {startItem}–{endItem}
            </strong>{" "}
            of <strong>{pagination.total}</strong> accounts
          </span>

          <div className="flex items-center gap-2.5">
            <label className="inline-flex items-center gap-1.5">
              <span>Rows</span>
              <select
                className="h-[30px] rounded-[6px] border border-border-default bg-surface px-2 text-[12.5px] text-ink-primary"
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

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                className="inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1 rounded-[6px] border border-border-default bg-surface px-2 text-[12.5px] font-medium text-ink-secondary hover:not-disabled:bg-surface-hover hover:not-disabled:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45"
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeftIcon size={15} />
              </button>
              <button
                type="button"
                className="inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1 rounded-[6px] border border-border-default bg-surface px-2 text-[12.5px] font-medium text-ink-secondary hover:not-disabled:bg-surface-hover hover:not-disabled:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45"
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
        <div
          className="fixed bottom-5 right-5 z-80 flex max-w-[340px] flex-col gap-2"
          role="status"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex animate-slide-up items-center gap-[9px] rounded-[10px] px-3.5 py-[11px] text-[13px] font-medium text-white shadow-[var(--shadow-md)] ${
                toast.tone === "error" ? "bg-danger" : "bg-dark"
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
