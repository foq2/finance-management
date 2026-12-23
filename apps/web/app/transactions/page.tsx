"use client";

import { Suspense, useCallback, useMemo, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import { transactionApi } from "../../lib/api";
import { useSession } from "../../lib/auth";
import { formatDate, formatMoney, shortenId } from "../../lib/format";
import {
  queryKeys,
  useAccountsQuery,
  useCreateTransactionMutation,
  useDeleteTransactionMutation,
  useTransactionDetailsQueries,
  useTransactionsQuery,
  useUpdateTransactionMutation,
} from "../../lib/queries";
import {
  btnIcon,
  btnIconDanger,
  btnPrimary,
  btnSecondary,
  tableHeadRow,
} from "../../lib/ui";
import { useToasts } from "../../lib/use-toasts";
import {
  ACCOUNT_TYPE_META,
  type CreateTransactionBody,
  type PaginationMeta,
  type Transaction,
  type TransactionDetail,
  type UpdateTransactionBody,
} from "../../lib/types";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { TransactionFormModal } from "../../components/TransactionFormModal";
import { TransactionDetailDrawer } from "../../components/TransactionDetailDrawer";
import { DeleteTransactionModal } from "../../components/DeleteTransactionModal";
import { PaginationBar } from "../../components/PaginationBar";
import { ToastList } from "../../components/ToastList";
import {
  AlertCircleIcon,
  CloseIcon,
  EditIcon,
  PlusIcon,
  ReceiptIcon,
  RefreshIcon,
  ScaleIcon,
  SearchIcon,
  TrashIcon,
} from "../../components/icons";

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  pageSize: 10,
  total: 0,
  totalPages: 1,
};

function getTransactionTotals(detail?: TransactionDetail): {
  debits: number;
  credits: number;
  balanced: boolean;
} {
  if (!detail || detail.entries.length === 0) {
    return { debits: 0, credits: 0, balanced: false };
  }
  let debits = 0;
  let credits = 0;
  for (const e of detail.entries) {
    const val = Number(e.amount) || 0;
    if (e.type === "debit") debits += val;
    else credits += val;
  }
  return {
    debits,
    credits,
    balanced: detail.entries.length >= 2 && Math.abs(debits - credits) <= 1e-6,
  };
}

function TransactionsPageContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const queryClient = useQueryClient();
  const session = useSession();
  const hasSession = Boolean(session);
  const { toasts, pushToast, dismissToast } = useToasts();

  const accountFilter = searchParams.get("accountId") ?? "";

  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDetail | null>(null);
  const [inspectingTxId, setInspectingTxId] = useState<string | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

  const updateAccountFilter = useCallback(
    (nextAccountId: string) => {
      setPage(1);
      const nextUrl = nextAccountId
        ? `/transactions?accountId=${encodeURIComponent(nextAccountId)}`
        : "/transactions";
      router.replace(nextUrl, { scroll: false });
    },
    [router],
  );

  const accountsQuery = useAccountsQuery(
    { page: 1, pageSize: 100 },
    hasSession,
  );

  const transactionsQuery = useTransactionsQuery(
    {
      page,
      pageSize,
      ...(accountFilter ? { accountId: accountFilter } : {}),
    },
    hasSession,
  );

  const accounts = useMemo(
    () => accountsQuery.data?.data ?? [],
    [accountsQuery.data],
  );
  const transactions = useMemo(
    () => transactionsQuery.data?.data ?? [],
    [transactionsQuery.data],
  );
  const pagination = transactionsQuery.data?.pagination ?? DEFAULT_PAGINATION;

  const transactionIds = useMemo(
    () => transactions.map((tx) => tx.id),
    [transactions],
  );
  const { detailsById, loadingDetails } = useTransactionDetailsQueries(
    transactionIds,
    hasSession,
  );

  const createTxMutation = useCreateTransactionMutation();
  const updateTxMutation = useUpdateTransactionMutation();
  const deleteTxMutation = useDeleteTransactionMutation();

  const loading = transactionsQuery.isPending;
  const refreshing = transactionsQuery.isFetching || accountsQuery.isFetching;
  const error = transactionsQuery.error
    ? transactionsQuery.error instanceof Error
      ? transactionsQuery.error.message
      : "Unable to load transactions. Please try again."
    : null;

  const accountsById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const trimmedSearch = searchQuery.trim();
  const isSearchActive = trimmedSearch.length > 0;

  const filteredTransactions = useMemo(() => {
    const q = trimmedSearch.toLowerCase();
    if (!q) return transactions;
    return transactions.filter((tx) => {
      const detail = detailsById[tx.id];
      const matchesMeta =
        tx.description.toLowerCase().includes(q) ||
        (tx.reference ?? "").toLowerCase().includes(q) ||
        tx.id.toLowerCase().includes(q);
      if (matchesMeta) return true;
      if (!detail) return false;
      return detail.entries.some((entry) => {
        const accName = accountsById.get(entry.accountId)?.name ?? "";
        return (
          accName.toLowerCase().includes(q) ||
          (entry.description ?? "").toLowerCase().includes(q)
        );
      });
    });
  }, [transactions, detailsById, accountsById, trimmedSearch]);

  const metrics = useMemo(() => {
    let loadedVolume = 0;
    let totalLines = 0;
    let verifiedCount = 0;
    let checkedCount = 0;

    for (const tx of filteredTransactions) {
      const detail = detailsById[tx.id];
      if (!detail) continue;
      checkedCount += 1;
      const totals = getTransactionTotals(detail);
      loadedVolume += totals.debits;
      totalLines += detail.entries.length;
      if (totals.balanced) verifiedCount += 1;
    }

    return {
      total: pagination.total,
      visibleCount: filteredTransactions.length,
      loadedVolume,
      totalLines,
      checkedCount,
      verifiedCount,
      selectedAccount: accountFilter
        ? (accountsById.get(accountFilter)?.name ?? "Selected account")
        : "All accounts",
    };
  }, [
    filteredTransactions,
    detailsById,
    pagination.total,
    accountFilter,
    accountsById,
  ]);

  async function handleRefresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all }),
    ]);
  }

  async function handleOpenEdit(tx: Transaction) {
    try {
      const detail = await queryClient.ensureQueryData({
        queryKey: queryKeys.transactions.detail(tx.id),
        queryFn: () => transactionApi.get(tx.id),
      });
      setEditingTx(detail);
      setFormOpen(true);
    } catch {
      pushToast("Unable to load transaction entries for editing", "error");
    }
  }

  async function handleSaveTransaction(
    payload: CreateTransactionBody | UpdateTransactionBody,
    editingId?: string,
  ) {
    if (editingId) {
      const updated = await updateTxMutation.mutateAsync({
        id: editingId,
        body: payload,
      });
      pushToast(`Updated "${updated.description}"`);
    } else {
      await createTxMutation.mutateAsync(payload as CreateTransactionBody);
      pushToast(`Posted "${payload.description}"`);
      setPage(1);
    }
  }

  async function handleDeleteTransaction(tx: Transaction) {
    try {
      await deleteTxMutation.mutateAsync(tx.id);
      pushToast(`Deleted "${tx.description}"`);
      if (inspectingTxId === tx.id) {
        setInspectingTxId(null);
      }
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to delete transaction",
        "error",
      );
    }
  }

  function handleCopy(value: string, label: string) {
    navigator.clipboard
      ?.writeText(value)
      .then(() => pushToast(`${label} copied`))
      .catch(() => pushToast(`Unable to copy ${label}`, "error"));
  }

  const inspectingDetail: TransactionDetail | null = inspectingTxId
    ? (detailsById[inspectingTxId] ??
      (() => {
        const base = transactions.find((t) => t.id === inspectingTxId);
        return base ? { ...base, entries: [] } : null;
      })())
    : null;

  const scopeCaption = isSearchActive
    ? `${metrics.visibleCount} matching on page`
    : metrics.selectedAccount;

  return (
    <WorkspaceShell
      mobileAction={
        <button
          type="button"
          className={`${btnPrimary} !h-[34px] !px-3 !text-[12.5px]`}
          onClick={() => {
            setEditingTx(null);
            setFormOpen(true);
          }}
        >
          <PlusIcon size={14} />
          <span>Post</span>
        </button>
      }
    >
      <header className="mb-6 flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="mb-1 text-[24px] font-semibold tracking-[-0.025em] text-ink-primary">
            Transactions
          </h1>
          <p className="text-[14px] text-ink-muted">
            Double-entry general ledger journal. Every entry balances total
            debits to total credits.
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
              setEditingTx(null);
              setFormOpen(true);
            }}
          >
            <PlusIcon size={15} />
            <span>New transaction</span>
          </button>
        </div>
      </header>

      {/* Reconciled KPI Row */}
      <section
        className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5"
        aria-label="Transaction summary"
      >
        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            {isSearchActive ? "Matching entries" : "Total transactions"}
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-ink-primary sm:text-[24px]">
            {isSearchActive ? metrics.visibleCount : metrics.total}
          </div>
          <div className="truncate text-[11.5px] text-ink-muted sm:text-[12px]">
            Scope: {scopeCaption}
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Journal volume
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-ink-primary sm:text-[24px]">
            {formatMoney(metrics.loadedVolume)}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            Debit total across {metrics.checkedCount} loaded
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Ledger lines
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-ink-primary sm:text-[24px]">
            {metrics.totalLines}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            Debit and credit legs loaded
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Balance check
          </div>
          <div
            className={`tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] sm:text-[24px] ${
              metrics.checkedCount === 0
                ? "text-ink-muted"
                : metrics.verifiedCount === metrics.checkedCount
                  ? "text-success"
                  : "text-danger"
            }`}
          >
            {metrics.checkedCount === 0
              ? "—"
              : `${metrics.verifiedCount} / ${metrics.checkedCount}`}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            {metrics.checkedCount === 0
              ? "No loaded journal entries"
              : metrics.verifiedCount === metrics.checkedCount
                ? "All loaded entries verified"
                : `${metrics.checkedCount - metrics.verifiedCount} entry out of balance`}
          </div>
        </div>
      </section>

      {/* Transactions Table Card */}
      <section className="overflow-hidden rounded-[14px] border border-border-subtle bg-surface shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-3.5 sm:px-[18px]">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              className="h-9 min-w-[220px] rounded-[10px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-ink-primary transition-[background-color,border-color,box-shadow] focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none"
              value={accountFilter}
              onChange={(e) => updateAccountFilter(e.target.value)}
              aria-label="Filter transactions by account"
            >
              <option value="">All accounts</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({ACCOUNT_TYPE_META[acc.type].label})
                </option>
              ))}
            </select>

            {accountFilter && (
              <button
                type="button"
                className={`${btnSecondary} !h-[34px] !px-3 !text-[12.5px]`}
                onClick={() => updateAccountFilter("")}
              >
                Clear account
              </button>
            )}
          </div>

          <div className="relative w-full md:w-[270px]">
            <SearchIcon
              size={15}
              className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              className="h-9 w-full rounded-[10px] border border-border-subtle bg-surface-subtle pl-9 pr-8 text-[13px] text-ink-primary transition-[background-color,border-color,box-shadow] placeholder:text-ink-muted/80 focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none"
              placeholder="Search description, ref, account…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search transactions"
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
              Retry loading transactions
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
                  <div className="skeleton h-4 w-52" />
                  <div className="skeleton h-3 w-36" />
                </div>
                <div className="skeleton h-5 w-24" />
              </div>
            ))}
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-[12px] border border-border-subtle bg-surface-subtle text-ink-muted">
              <ReceiptIcon size={22} />
            </div>
            <h3 className="text-[15px] font-semibold text-ink-primary">
              {isSearchActive || accountFilter
                ? "No matching transactions"
                : "No transactions posted yet"}
            </h3>
            <p className="mb-2 max-w-[360px] text-[13.5px] leading-relaxed text-ink-muted">
              {isSearchActive || accountFilter
                ? "Clear your search or switch the account filter to view more journal entries."
                : "Post your first double-entry transaction to update account balances."}
            </p>
            {isSearchActive || accountFilter ? (
              <button
                type="button"
                className={btnSecondary}
                onClick={() => {
                  setSearchQuery("");
                  updateAccountFilter("");
                }}
              >
                Clear filters
              </button>
            ) : (
              <button
                type="button"
                className={btnPrimary}
                onClick={() => {
                  setEditingTx(null);
                  setFormOpen(true);
                }}
              >
                <PlusIcon size={15} />
                <span>Post transaction</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border-subtle md:hidden">
              {filteredTransactions.map((tx) => {
                const detail = detailsById[tx.id];
                const isDetailLoading = loadingDetails[tx.id];
                const { debits } = getTransactionTotals(detail);

                return (
                  <article
                    key={tx.id}
                    className="flex flex-col gap-2.5 px-4 py-4 transition-colors hover:bg-surface-subtle"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <button
                        type="button"
                        className="min-w-0 flex-1 text-left"
                        onClick={() => setInspectingTxId(tx.id)}
                      >
                        <div className="tabular text-[12px] text-ink-muted">
                          {formatDate(tx.date)}
                          {tx.reference ? ` · ${tx.reference}` : ""}
                        </div>
                        <div className="mt-0.5 text-[14.5px] font-semibold text-ink-primary">
                          {tx.description}
                        </div>
                      </button>

                      <div className="shrink-0 text-right">
                        {isDetailLoading && !detail ? (
                          <div className="skeleton ml-auto h-4 w-20" />
                        ) : detail ? (
                          <div className="tabular text-[15px] font-semibold text-ink-primary">
                            {formatMoney(debits)}
                          </div>
                        ) : (
                          <span className="text-[13px] text-ink-muted">—</span>
                        )}
                      </div>
                    </div>

                    {detail && detail.entries.length > 0 && (
                      <div className="flex flex-col gap-1 rounded-[8px] border border-border-subtle bg-surface-subtle px-2.5 py-2">
                        {detail.entries.slice(0, 2).map((entry) => {
                          const acc = accountsById.get(entry.accountId);
                          return (
                            <div
                              key={entry.id}
                              className="flex items-center justify-between gap-2 text-[12px] text-ink-secondary"
                            >
                              <span className="flex min-w-0 items-center gap-1.5">
                                <span
                                  className={`inline-flex h-[18px] w-6 shrink-0 items-center justify-center rounded-[4px] border text-[10px] font-bold ${
                                    entry.type === "debit"
                                      ? "border-[var(--type-asset-border)] bg-[var(--type-asset-bg)] text-[var(--type-asset-fg)]"
                                      : "border-[var(--type-liability-border)] bg-[var(--type-liability-bg)] text-[var(--type-liability-fg)]"
                                  }`}
                                >
                                  {entry.type === "debit" ? "DR" : "CR"}
                                </span>
                                <span className="truncate">
                                  {acc ? acc.name : shortenId(entry.accountId)}
                                </span>
                              </span>
                              <span className="tabular shrink-0 font-medium text-ink-primary">
                                {formatMoney(entry.amount)}
                              </span>
                            </div>
                          );
                        })}
                        {detail.entries.length > 2 && (
                          <span className="text-[11.5px] text-ink-muted">
                            +{detail.entries.length - 2} more{" "}
                            {detail.entries.length - 2 === 1 ? "line" : "lines"}
                          </span>
                        )}
                      </div>
                    )}

                    <div className="flex items-center justify-end gap-1">
                      <button
                        type="button"
                        className={btnIcon}
                        aria-label={`Inspect ${tx.description}`}
                        onClick={() => setInspectingTxId(tx.id)}
                      >
                        <ScaleIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className={btnIcon}
                        aria-label={`Edit ${tx.description}`}
                        onClick={() => void handleOpenEdit(tx)}
                      >
                        <EditIcon size={15} />
                      </button>
                      <button
                        type="button"
                        className={btnIconDanger}
                        aria-label={`Delete ${tx.description}`}
                        onClick={() => setDeletingTx(tx)}
                      >
                        <TrashIcon size={15} />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Journal Table */}
            <div className="hidden w-full overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className={tableHeadRow}>
                    <th className="whitespace-nowrap px-[18px] py-3">Date</th>
                    <th className="whitespace-nowrap px-[18px] py-3">
                      Description
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3">
                      Journal lines
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3 text-right">
                      Amount
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {filteredTransactions.map((tx) => {
                    const detail = detailsById[tx.id];
                    const isDetailLoading = loadingDetails[tx.id];
                    const { debits } = getTransactionTotals(detail);

                    return (
                      <tr
                        key={tx.id}
                        className="cursor-pointer transition-colors hover:bg-surface-subtle"
                        onClick={() => setInspectingTxId(tx.id)}
                      >
                        <td className="tabular whitespace-nowrap px-[18px] py-3.5 align-middle text-[13px] text-ink-muted">
                          {formatDate(tx.date)}
                        </td>

                        <td className="min-w-[210px] px-[18px] py-3.5 align-middle">
                          <div className="mb-1 text-[14px] font-semibold text-ink-primary">
                            {tx.description}
                          </div>
                          <div>
                            {tx.reference ? (
                              <span className="mono inline-flex items-center rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11px] font-medium text-ink-secondary">
                                {tx.reference}
                              </span>
                            ) : (
                              <span className="text-[12px] text-ink-muted">
                                No reference
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-[18px] py-3.5 align-middle">
                          {isDetailLoading && !detail ? (
                            <div className="skeleton h-4 w-[170px]" />
                          ) : detail && detail.entries.length > 0 ? (
                            <div className="flex min-w-[220px] flex-col gap-1">
                              {detail.entries.slice(0, 2).map((entry) => {
                                const acc = accountsById.get(entry.accountId);
                                return (
                                  <div
                                    key={entry.id}
                                    className="flex items-center gap-1.5 text-[12.5px] text-ink-secondary"
                                  >
                                    <span
                                      className={`inline-flex h-[18px] w-6 shrink-0 items-center justify-center rounded-[4px] border text-[10px] font-bold ${
                                        entry.type === "debit"
                                          ? "border-[var(--type-asset-border)] bg-[var(--type-asset-bg)] text-[var(--type-asset-fg)]"
                                          : "border-[var(--type-liability-border)] bg-[var(--type-liability-bg)] text-[var(--type-liability-fg)]"
                                      }`}
                                    >
                                      {entry.type === "debit" ? "DR" : "CR"}
                                    </span>
                                    <span className="max-w-[170px] truncate">
                                      {acc
                                        ? acc.name
                                        : shortenId(entry.accountId)}
                                    </span>
                                    <span className="tabular text-ink-primary">
                                      {formatMoney(entry.amount)}
                                    </span>
                                  </div>
                                );
                              })}
                              {detail.entries.length > 2 && (
                                <span className="text-[11.5px] text-ink-muted">
                                  +{detail.entries.length - 2} more{" "}
                                  {detail.entries.length - 2 === 1
                                    ? "line"
                                    : "lines"}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="text-[12.5px] text-ink-muted">
                              Click to inspect
                            </span>
                          )}
                        </td>

                        <td className="px-[18px] py-3.5 text-right align-middle">
                          {isDetailLoading && !detail ? (
                            <div className="skeleton ml-auto h-4 w-20" />
                          ) : detail ? (
                            <>
                              <div className="tabular whitespace-nowrap text-[14px] font-semibold text-ink-primary">
                                {formatMoney(debits)}
                              </div>
                              <div className="mt-0.5 whitespace-nowrap text-[11.5px] text-ink-muted">
                                {detail.entries.length} lines
                              </div>
                            </>
                          ) : (
                            <span className="text-[12.5px] text-ink-muted">
                              —
                            </span>
                          )}
                        </td>

                        <td
                          className="px-[18px] py-3.5 text-right align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="inline-flex items-center justify-end gap-1">
                            <button
                              type="button"
                              className={btnIcon}
                              title="Inspect journal entries"
                              aria-label={`Inspect ${tx.description}`}
                              onClick={() => setInspectingTxId(tx.id)}
                            >
                              <ScaleIcon size={15} />
                            </button>
                            <button
                              type="button"
                              className={btnIcon}
                              title="Edit transaction"
                              aria-label={`Edit ${tx.description}`}
                              onClick={() => void handleOpenEdit(tx)}
                            >
                              <EditIcon size={15} />
                            </button>
                            <button
                              type="button"
                              className={btnIconDanger}
                              title="Delete transaction"
                              aria-label={`Delete ${tx.description}`}
                              onClick={() => setDeletingTx(tx)}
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
          itemLabel="transactions"
          filteredCount={filteredTransactions.length}
          isClientFiltered={isSearchActive}
          loading={refreshing}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
        />
      </section>

      <TransactionFormModal
        open={formOpen}
        transaction={editingTx}
        accounts={accounts}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveTransaction}
      />

      <TransactionDetailDrawer
        transaction={inspectingDetail}
        accountsById={accountsById}
        loading={
          inspectingTxId ? Boolean(loadingDetails[inspectingTxId]) : false
        }
        onClose={() => setInspectingTxId(null)}
        onEdit={(tx) => {
          setEditingTx(tx);
          setFormOpen(true);
        }}
        onDelete={(tx) => setDeletingTx(tx)}
        onCopy={handleCopy}
        onFilterByAccount={updateAccountFilter}
      />

      <DeleteTransactionModal
        transaction={deletingTx}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleDeleteTransaction}
      />

      <ToastList toasts={toasts} onDismiss={dismissToast} />
    </WorkspaceShell>
  );
}

export default function TransactionsPage() {
  return (
    <Suspense
      fallback={
        <main className="flex min-h-screen items-center justify-center gap-2.5 bg-canvas text-[13.5px] text-ink-muted">
          <span className="spinner" />
          <span>Loading transactions…</span>
        </main>
      }
    >
      <TransactionsPageContent />
    </Suspense>
  );
}
