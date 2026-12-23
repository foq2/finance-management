"use client";

import { useCallback, useMemo, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import {
  ACCOUNT_TYPE_META,
  ACCOUNT_TYPES,
  type Account,
  type AccountType,
  type CreateAccountBody,
  type PaginationMeta,
  type UpdateAccountBody,
} from "../../lib/types";
import { useSession } from "../../lib/auth";
import { formatDate, formatMoney, shortenId } from "../../lib/format";
import {
  queryKeys,
  useAccountBalancesQueries,
  useAccountsQuery,
  useCategoriesQuery,
  useCreateAccountMutation,
  useDeleteAccountMutation,
  useUpdateAccountMutation,
} from "../../lib/queries";
import {
  ACCOUNT_TYPE_BADGE,
  btnIcon,
  btnIconDanger,
  btnPrimary,
  btnSecondary,
  tableHeadRow,
} from "../../lib/ui";
import { useToasts } from "../../lib/use-toasts";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { AccountFormModal } from "../../components/AccountFormModal";
import { AccountBalanceDrawer } from "../../components/AccountBalanceDrawer";
import { DeleteAccountModal } from "../../components/DeleteAccountModal";
import { PaginationBar } from "../../components/PaginationBar";
import { ToastList } from "../../components/ToastList";
import {
  AlertCircleIcon,
  CloseIcon,
  CopyIcon,
  EditIcon,
  PlusIcon,
  RefreshIcon,
  ScaleIcon,
  SearchIcon,
  TrashIcon,
  WalletIcon,
} from "../../components/icons";

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  pageSize: 10,
  total: 0,
  totalPages: 1,
};

export default function AccountsPage() {
  const queryClient = useQueryClient();
  const session = useSession();
  const hasSession = Boolean(session);
  const { toasts, pushToast, dismissToast } = useToasts();

  const [typeFilter, setTypeFilter] = useState<AccountType | "all">("all");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<Account | null>(null);
  const [inspectingAccountId, setInspectingAccountId] = useState<string | null>(
    null,
  );
  const [deletingAccount, setDeletingAccount] = useState<Account | null>(null);

  const accountsQuery = useAccountsQuery(
    {
      page,
      pageSize,
      ...(typeFilter !== "all" ? { type: typeFilter } : {}),
    },
    hasSession,
  );

  const categoriesQuery = useCategoriesQuery(
    { page: 1, pageSize: 100 },
    hasSession,
  );

  const accounts = useMemo(
    () => accountsQuery.data?.data ?? [],
    [accountsQuery.data],
  );
  const pagination = accountsQuery.data?.pagination ?? DEFAULT_PAGINATION;
  const categories = useMemo(
    () => categoriesQuery.data?.data ?? [],
    [categoriesQuery.data],
  );

  const accountIds = useMemo(() => accounts.map((a) => a.id), [accounts]);
  const { balances, loadingBalances } = useAccountBalancesQueries(
    accountIds,
    hasSession,
  );

  const createAccountMutation = useCreateAccountMutation();
  const updateAccountMutation = useUpdateAccountMutation();
  const deleteAccountMutation = useDeleteAccountMutation();

  const loading = accountsQuery.isPending;
  const refreshing = accountsQuery.isFetching || categoriesQuery.isFetching;
  const error = accountsQuery.error
    ? accountsQuery.error instanceof Error
      ? accountsQuery.error.message
      : "Unable to load accounts. Please try again."
    : null;

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const getCategoryPath = useCallback(
    (categoryId: string | null | undefined): string | null => {
      if (!categoryId) return null;
      const cat = categoryById.get(categoryId);
      if (!cat) return null;
      const parts: string[] = [cat.name];
      let cursor = cat.parentId ? categoryById.get(cat.parentId) : undefined;
      let guard = 0;
      while (cursor && guard < 6) {
        parts.unshift(cursor.name);
        cursor = cursor.parentId
          ? categoryById.get(cursor.parentId)
          : undefined;
        guard += 1;
      }
      return parts.join(" / ");
    },
    [categoryById],
  );

  const trimmedSearch = searchQuery.trim();
  const isSearchActive = trimmedSearch.length > 0;

  const filteredAccounts = useMemo(() => {
    const q = trimmedSearch.toLowerCase();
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
  }, [accounts, categoryById, trimmedSearch]);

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
    let assetCount = 0;
    let liabilityCount = 0;

    for (const acc of filteredAccounts) {
      const bal = Number(balances[acc.id]?.balance ?? 0);
      if (Number.isNaN(bal)) continue;
      if (acc.type === "asset") {
        totalAssets += bal;
        assetCount += 1;
      }
      if (acc.type === "liability") {
        totalLiabilities += bal;
        liabilityCount += 1;
      }
    }

    return {
      totalAssets,
      totalLiabilities,
      netPosition: totalAssets - totalLiabilities,
      assetCount,
      liabilityCount,
    };
  }, [filteredAccounts, balances]);

  const inspectingAccount = useMemo(
    () =>
      inspectingAccountId
        ? (accounts.find((a) => a.id === inspectingAccountId) ?? null)
        : null,
    [accounts, inspectingAccountId],
  );

  async function handleRefresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all }),
    ]);
  }

  async function handleRefreshBalance(accountId: string) {
    await queryClient.invalidateQueries({
      queryKey: queryKeys.accounts.balance(accountId),
    });
  }

  async function handleSaveAccount(
    payload: CreateAccountBody | UpdateAccountBody,
    editingId?: string,
  ) {
    if (editingId) {
      const updated = await updateAccountMutation.mutateAsync({
        id: editingId,
        body: payload,
      });
      pushToast(`Updated "${updated.name}"`);
    } else {
      await createAccountMutation.mutateAsync(payload as CreateAccountBody);
      pushToast(`Created "${payload.name}"`);
      setPage(1);
    }
  }

  async function handleDeleteAccount(account: Account) {
    try {
      await deleteAccountMutation.mutateAsync(account.id);
      pushToast(`Deleted "${account.name}"`);
      if (inspectingAccountId === account.id) {
        setInspectingAccountId(null);
      }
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
      .then(() => pushToast(`${label} copied`))
      .catch(() => pushToast(`Unable to copy ${label}`, "error"));
  }

  function handleTypeFilterChange(next: AccountType | "all") {
    setTypeFilter(next);
    setPage(1);
  }

  const scopeLabel = isSearchActive
    ? `${filteredAccounts.length} matching on page`
    : typeFilter === "all"
      ? `${accounts.length} loaded on page`
      : `${ACCOUNT_TYPE_META[typeFilter].pluralLabel} on page`;

  return (
    <WorkspaceShell
      mobileAction={
        <button
          type="button"
          className={`${btnPrimary} !h-[34px] !px-3 !text-[12.5px]`}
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
      <header className="mb-6 flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="mb-1 text-[24px] font-semibold tracking-[-0.025em] text-ink-primary">
            Chart of Accounts
          </h1>
          <p className="text-[14px] text-ink-muted">
            Manage ledger accounts, classifications, and double-entry balances.
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-start gap-2.5">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void handleRefresh()}
            disabled={refreshing}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={`${btnPrimary} !hidden md:!inline-flex`}
            onClick={() => {
              setEditingAccount(null);
              setFormOpen(true);
            }}
          >
            <PlusIcon size={15} />
            <span>New account</span>
          </button>
        </div>
      </header>

      {/* Reconciled KPI Row */}
      <section
        className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5"
        aria-label="Account summary"
      >
        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            {isSearchActive ? "Matching accounts" : "Total accounts"}
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-ink-primary sm:text-[24px]">
            {isSearchActive ? filteredAccounts.length : pagination.total}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            {isSearchActive
              ? `Filtered from ${pagination.total} total`
              : typeFilter === "all"
                ? "Across all 5 account types"
                : `Filtered by ${ACCOUNT_TYPE_META[typeFilter].pluralLabel}`}
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Assets
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-[var(--type-asset-fg)] sm:text-[24px]">
            {formatMoney(summary.totalAssets)}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            {summary.assetCount} asset{" "}
            {summary.assetCount === 1 ? "account" : "accounts"} ({scopeLabel})
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Liabilities
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-[var(--type-liability-fg)] sm:text-[24px]">
            {formatMoney(summary.totalLiabilities)}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            {summary.liabilityCount} liability{" "}
            {summary.liabilityCount === 1 ? "account" : "accounts"} (
            {scopeLabel})
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Net position
          </div>
          <div
            className={`tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] sm:text-[24px] ${
              summary.netPosition >= 0
                ? "text-ink-primary"
                : "text-[var(--type-liability-fg)]"
            }`}
          >
            {formatMoney(summary.netPosition)}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            Assets minus liabilities ({scopeLabel})
          </div>
        </div>
      </section>

      {/* Accounts Table Card */}
      <section className="overflow-hidden rounded-[14px] border border-border-subtle bg-surface shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-3.5 sm:px-[18px]">
          <div
            className="flex flex-wrap items-center gap-1 rounded-[10px] border border-border-subtle bg-surface-subtle p-[3px]"
            role="tablist"
            aria-label="Filter by account type"
          >
            <button
              type="button"
              role="tab"
              aria-selected={typeFilter === "all"}
              className={`h-[30px] rounded-[7px] px-3 text-[12.5px] font-medium transition-all ${
                typeFilter === "all"
                  ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                  : "text-ink-secondary hover:text-ink-primary"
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
                className={`h-[30px] rounded-[7px] px-3 text-[12.5px] font-medium transition-all ${
                  typeFilter === t
                    ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
                onClick={() => handleTypeFilterChange(t)}
              >
                {ACCOUNT_TYPE_META[t].label}
              </button>
            ))}
          </div>

          <div className="relative w-full md:w-[270px]">
            <SearchIcon
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              className="h-9 w-full rounded-[10px] border border-border-subtle bg-surface-subtle pl-9 pr-8 text-[13px] text-ink-primary transition-[background-color,border-color,box-shadow] placeholder:text-ink-muted/80 focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none"
              placeholder="Search name, notes, category…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search accounts"
            />
            {isSearchActive && (
              <button
                type="button"
                className="absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-hover hover:text-ink-primary"
                onClick={() => setSearchQuery("")}
                aria-label="Clear search"
              >
                <CloseIcon size={13} />
              </button>
            )}
          </div>
        </div>

        {error && (
          <div
            className="mx-4 my-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] text-danger sm:mx-[18px]"
            role="alert"
          >
            <div className="flex items-center gap-2">
              <AlertCircleIcon size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className={`${btnSecondary} !h-[30px] !px-3 !text-xs`}
              onClick={() => void handleRefresh()}
            >
              Retry loading accounts
            </button>
          </div>
        )}

        {loading ? (
          <div className="divide-y divide-border-subtle">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4 px-[18px] py-4"
              >
                <div className="space-y-1.5">
                  <div className="skeleton h-4 w-44" />
                  <div className="skeleton h-3 w-56" />
                </div>
                <div className="skeleton h-5 w-24" />
              </div>
            ))}
          </div>
        ) : filteredAccounts.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-[12px] border border-border-subtle bg-surface-subtle text-ink-muted">
              <WalletIcon size={22} />
            </div>
            <h3 className="text-[15px] font-semibold text-ink-primary">
              {isSearchActive || typeFilter !== "all"
                ? "No matching accounts"
                : "No accounts yet"}
            </h3>
            <p className="mb-2 max-w-[360px] text-[13.5px] leading-relaxed text-ink-muted">
              {isSearchActive || typeFilter !== "all"
                ? "Clear your search or switch to another account type to view more accounts."
                : "Create your first asset, liability, equity, income, or expense account to track balances."}
            </p>
            {isSearchActive || typeFilter !== "all" ? (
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
                <span>Create account</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border-subtle md:hidden">
              {filteredAccounts.map((acc) => {
                const meta = ACCOUNT_TYPE_META[acc.type];
                const bal = balances[acc.id];
                const isBalLoading = loadingBalances[acc.id];
                const cat = categoryById.get(acc.categoryId);

                return (
                  <article
                    key={acc.id}
                    className="flex flex-col gap-3 px-4 py-4 transition-colors hover:bg-surface-subtle"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => setInspectingAccountId(acc.id)}
                      >
                        <div className="truncate text-[14.5px] font-semibold text-ink-primary">
                          {acc.name}
                        </div>
                        <div className="mt-0.5 line-clamp-2 text-[12.5px] text-ink-muted">
                          {acc.description || "No description"}
                        </div>
                      </button>

                      <div className="shrink-0 text-right">
                        {isBalLoading && !bal ? (
                          <div className="skeleton ml-auto h-4 w-20" />
                        ) : bal ? (
                          <div className="tabular text-[15px] font-semibold text-ink-primary">
                            {formatMoney(bal.balance)}
                          </div>
                        ) : (
                          <span className="text-[13px] text-ink-muted">—</span>
                        )}
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span
                          className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium ${ACCOUNT_TYPE_BADGE[acc.type]}`}
                        >
                          <span className="h-1.5 w-1.5 rounded-full bg-current" />
                          {meta.label}
                        </span>
                        {cat && (
                          <span className="rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] text-ink-secondary">
                            {cat.name}
                          </span>
                        )}
                      </div>

                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          className={btnIcon}
                          aria-label={`Inspect balance for ${acc.name}`}
                          onClick={() => setInspectingAccountId(acc.id)}
                        >
                          <ScaleIcon size={15} />
                        </button>
                        <button
                          type="button"
                          className={btnIcon}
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
                          aria-label={`Delete ${acc.name}`}
                          onClick={() => setDeletingAccount(acc)}
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Ledger Table */}
            <div className="hidden w-full overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className={tableHeadRow}>
                    <th className="whitespace-nowrap px-[18px] py-3">Account</th>
                    <th className="whitespace-nowrap px-[18px] py-3">Type</th>
                    <th className="whitespace-nowrap px-[18px] py-3">
                      Category
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3 text-right">
                      Balance
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3">Updated</th>
                    <th className="whitespace-nowrap px-[18px] py-3 text-right">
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
                        onClick={() => setInspectingAccountId(acc.id)}
                      >
                        <td className="min-w-[210px] px-[18px] py-3.5 align-middle">
                          <div className="mb-0.5 text-[14px] font-semibold text-ink-primary">
                            {acc.name}
                          </div>
                          <div className="max-w-[320px] truncate text-[12.5px] text-ink-muted">
                            {acc.description || "—"}
                          </div>
                        </td>

                        <td className="px-[18px] py-3.5 align-middle">
                          <span
                            className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${ACCOUNT_TYPE_BADGE[acc.type]}`}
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
                              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-[7px] border border-border-subtle bg-surface-subtle px-2.5 py-1 text-[12px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary ${
                                cat ? "" : "mono"
                              }`}
                              onClick={() =>
                                handleCopy(acc.categoryId, "Category ID")
                              }
                              title={`Copy category ID: ${acc.categoryId}`}
                            >
                              <span>
                                {cat ? cat.name : shortenId(acc.categoryId)}
                              </span>
                              <CopyIcon size={12} />
                            </button>
                          ) : (
                            <span className="text-[12.5px] text-ink-muted">
                              —
                            </span>
                          )}
                        </td>

                        <td className="px-[18px] py-3.5 text-right align-middle">
                          {isBalLoading && !bal ? (
                            <div className="skeleton ml-auto h-4 w-[84px]" />
                          ) : bal ? (
                            <>
                              <div className="tabular whitespace-nowrap text-[14px] font-semibold text-ink-primary">
                                {formatMoney(bal.balance)}
                              </div>
                              <div className="tabular mt-0.5 whitespace-nowrap text-[11.5px] text-ink-muted">
                                DR {formatMoney(bal.totalDebit)} · CR{" "}
                                {formatMoney(bal.totalCredit)}
                              </div>
                            </>
                          ) : (
                            <span className="text-[12.5px] text-ink-muted">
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
                              onClick={() => setInspectingAccountId(acc.id)}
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
            </div>
          </>
        )}

        <PaginationBar
          pagination={pagination}
          pageSize={pageSize}
          itemLabel="accounts"
          filteredCount={filteredAccounts.length}
          isClientFiltered={isSearchActive}
          loading={refreshing}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
        />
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
        categoryLabel={
          inspectingAccount
            ? getCategoryPath(inspectingAccount.categoryId)
            : null
        }
        balance={inspectingAccount ? balances[inspectingAccount.id] : undefined}
        loadingBalance={
          inspectingAccount
            ? Boolean(loadingBalances[inspectingAccount.id])
            : false
        }
        onClose={() => setInspectingAccountId(null)}
        onRefreshBalance={(id) => void handleRefreshBalance(id)}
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

      <ToastList toasts={toasts} onDismiss={dismissToast} />
    </WorkspaceShell>
  );
}
