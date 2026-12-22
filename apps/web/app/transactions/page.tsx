"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { accountApi, ApiClientError, transactionApi } from "../../lib/api";
import { formatDate, formatMoney, shortenId } from "../../lib/format";
import { btnIcon, btnIconDanger, btnPrimary, btnSecondary } from "../../lib/ui";
import {
  ACCOUNT_TYPE_META,
  type Account,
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
import {
  AlertCircleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  PlusIcon,
  ReceiptIcon,
  RefreshIcon,
  ScaleIcon,
  SearchIcon,
  TrashIcon,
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

function getTransactionTotal(detail?: TransactionDetail): number {
  if (!detail) return 0;
  let debits = 0;
  for (const e of detail.entries) {
    if (e.type === "debit") debits += Number(e.amount) || 0;
  }
  return debits;
}

export default function TransactionsPage() {
  const router = useRouter();

  const [shellReady, setShellReady] = useState(false);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [detailsById, setDetailsById] = useState<
    Record<string, TransactionDetail>
  >({});
  const [loadingDetails, setLoadingDetails] = useState<Record<string, boolean>>(
    {},
  );
  const [pagination, setPagination] =
    useState<PaginationMeta>(DEFAULT_PAGINATION);

  const [accountFilter, setAccountFilter] = useState<string>("");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<TransactionDetail | null>(null);
  const [inspectingTxId, setInspectingTxId] = useState<string | null>(null);
  const [deletingTx, setDeletingTx] = useState<Transaction | null>(null);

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

  const fetchDetail = useCallback(async (txId: string) => {
    setLoadingDetails((prev) => ({ ...prev, [txId]: true }));
    try {
      const detail = await transactionApi.get(txId);
      setDetailsById((prev) => ({ ...prev, [txId]: detail }));
      return detail;
    } catch {
      return null;
    } finally {
      setLoadingDetails((prev) => ({ ...prev, [txId]: false }));
    }
  }, []);

  const loadAccounts = useCallback(async () => {
    try {
      const res = await accountApi.list({ page: 1, pageSize: 100 });
      setAccounts(res.data);
    } catch {
      // Non-fatal if accounts fail; table still renders transaction rows
    }
  }, []);

  const loadTransactions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await transactionApi.list({
        page,
        pageSize,
        ...(accountFilter ? { accountId: accountFilter } : {}),
      });
      setTransactions(res.data);
      setPagination(res.pagination);

      await Promise.allSettled(res.data.map((tx) => fetchDetail(tx.id)));
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        router.replace("/login");
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load transactions. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, accountFilter, fetchDetail, router]);

  useEffect(() => {
    if (!shellReady) return;
    void loadAccounts();
  }, [shellReady, loadAccounts]);

  useEffect(() => {
    if (!shellReady) return;
    void loadTransactions();
  }, [shellReady, loadTransactions]);

  const accountsById = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts],
  );

  const filteredTransactions = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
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
  }, [transactions, detailsById, accountsById, searchQuery]);

  const metrics = useMemo(() => {
    let loadedVolume = 0;
    let totalLines = 0;
    for (const tx of transactions) {
      const detail = detailsById[tx.id];
      if (!detail) continue;
      loadedVolume += getTransactionTotal(detail);
      totalLines += detail.entries.length;
    }
    return {
      total: pagination.total,
      loadedVolume,
      totalLines,
      selectedAccount: accountFilter
        ? accountsById.get(accountFilter)?.name ?? "Selected Account"
        : "All Accounts",
    };
  }, [transactions, detailsById, pagination.total, accountFilter, accountsById]);

  async function handleOpenEdit(tx: Transaction) {
    let detail: TransactionDetail | null = detailsById[tx.id] ?? null;
    if (!detail) {
      detail = await fetchDetail(tx.id);
    }
    if (!detail) {
      pushToast("Unable to load transaction entries for editing", "error");
      return;
    }
    setEditingTx(detail);
    setFormOpen(true);
  }

  async function handleSaveTransaction(
    payload: CreateTransactionBody | UpdateTransactionBody,
    editingId?: string,
  ) {
    if (editingId) {
      const updated = await transactionApi.update(editingId, payload);
      setDetailsById((prev) => ({ ...prev, [editingId]: updated }));
      setTransactions((prev) =>
        prev.map((item) =>
          item.id === editingId
            ? {
                id: updated.id,
                userId: updated.userId,
                date: updated.date,
                description: updated.description,
                reference: updated.reference,
                createdAt: updated.createdAt,
                updatedAt: updated.updatedAt,
              }
            : item,
        ),
      );
      pushToast(`Updated "${updated.description}"`);
    } else {
      await transactionApi.create(payload as CreateTransactionBody);
      pushToast(`Posted "${payload.description}"`);
      setPage(1);
      await loadTransactions();
    }
  }

  async function handleDeleteTransaction(tx: Transaction) {
    try {
      await transactionApi.remove(tx.id);
      pushToast(`Deleted "${tx.description}"`);
      if (inspectingTxId === tx.id) {
        setInspectingTxId(null);
      }
      await loadTransactions();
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
      .then(() => pushToast(`${label} copied to clipboard`))
      .catch(() => pushToast(`Unable to copy ${label}`, "error"));
  }

  const inspectingDetail: TransactionDetail | null = inspectingTxId
    ? detailsById[inspectingTxId] ??
      (() => {
        const base = transactions.find((t) => t.id === inspectingTxId);
        return base ? { ...base, entries: [] } : null;
      })()
    : null;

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
            setEditingTx(null);
            setFormOpen(true);
          }}
        >
          <PlusIcon size={14} />
          <span>Post</span>
        </button>
      }
    >
      <header className="mb-6 flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="mb-1 text-2xl font-semibold tracking-[-0.025em] text-ink-primary">
            Transactions
          </h1>
          <p className="text-[13.5px] text-ink-muted">
            Double-entry general ledger journal. Every posted transaction
            balances total debits to total credits.
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-start gap-2.5">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void loadTransactions()}
            disabled={loading}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={btnPrimary}
            onClick={() => {
              setEditingTx(null);
              setFormOpen(true);
            }}
          >
            <PlusIcon size={15} />
            <span>New Transaction</span>
          </button>
        </div>
      </header>

      {/* Summary KPI Row */}
      <section
        className="mb-[22px] grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        aria-label="Transaction summary"
      >
        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Total Transactions
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-ink-primary">
            {metrics.total}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Scope: {metrics.selectedAccount}
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Journal Volume (Page)
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-ink-primary">
            {formatMoney(metrics.loadedVolume)}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Sum of balanced debit sides
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Entry Lines (Page)
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-ink-primary">
            {metrics.totalLines}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Debit &amp; credit ledger legs
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Ledger Integrity
          </div>
          <div className="mb-1 text-[22px] font-semibold tracking-[-0.025em] text-[var(--type-asset-fg)]">
            Balanced
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Debits equal credits on all entries
          </div>
        </div>
      </section>

      {/* Transactions Table Card */}
      <section className="overflow-hidden rounded-[14px] border border-border-subtle bg-surface shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-[18px] py-3.5">
          <div className="flex flex-wrap items-center gap-2.5">
            <select
              className="h-9 min-w-[220px] rounded-[10px] border border-border-subtle bg-surface-subtle px-3 text-[13px] text-ink-primary outline-none transition-[background-color,border-color,box-shadow] focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_var(--accent-primary-ring)]"
              value={accountFilter}
              onChange={(e) => {
                setAccountFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter transactions by account"
            >
              <option value="">All Accounts</option>
              {accounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name} ({ACCOUNT_TYPE_META[acc.type].label})
                </option>
              ))}
            </select>

            {accountFilter && (
              <button
                type="button"
                className={`${btnSecondary} !h-[34px] !px-2.5 !text-[12.5px]`}
                onClick={() => {
                  setAccountFilter("");
                  setPage(1);
                }}
              >
                Clear account
              </button>
            )}
          </div>

          <div className="relative w-full max-w-full md:w-[260px]">
            <SearchIcon
              size={15}
              className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-ink-muted"
            />
            <input
              type="search"
              className="h-9 w-full rounded-[10px] border border-border-subtle bg-surface-subtle pl-[34px] pr-3 text-[13px] outline-none transition-[background-color,border-color,box-shadow] focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_var(--accent-primary-ring)]"
              placeholder="Search description, ref, account…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search transactions"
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
              onClick={() => void loadTransactions()}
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
                    Date
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Description
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Journal Entries
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Amount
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
                      <div className="skeleton h-3.5 w-[88px]" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton mb-1.5 h-[15px] w-[200px]" />
                      <div className="skeleton h-4 w-[84px]" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton mb-[5px] h-3.5 w-[190px]" />
                      <div className="skeleton h-3.5 w-[170px]" />
                    </td>
                    <td className="px-[18px] py-3.5 text-right align-middle">
                      <div className="skeleton ml-auto h-[15px] w-[86px]" />
                    </td>
                    <td className="px-[18px] py-3.5 text-right align-middle">
                      <div className="skeleton ml-auto h-6 w-[86px]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : filteredTransactions.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
              <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-[14px] border border-border-subtle bg-surface-subtle text-ink-muted">
                <ReceiptIcon size={22} />
              </div>
              <h3 className="text-[15px] font-semibold text-ink-primary">
                {searchQuery || accountFilter
                  ? "No matching transactions"
                  : "No transactions posted yet"}
              </h3>
              <p className="mb-2 max-w-[360px] text-[13.5px] leading-normal text-ink-muted">
                {searchQuery || accountFilter
                  ? "Try clearing your search or switching the selected account filter."
                  : "Record your first double-entry transaction to start updating account balances."}
              </p>
              {searchQuery || accountFilter ? (
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() => {
                    setSearchQuery("");
                    setAccountFilter("");
                    setPage(1);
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
                  <span>Post Transaction</span>
                </button>
              )}
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-[0.05em] text-ink-muted">
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Date
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Description
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Journal Entries
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Amount
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {filteredTransactions.map((tx) => {
                  const detail = detailsById[tx.id];
                  const isDetailLoading = loadingDetails[tx.id];
                  const amount = getTransactionTotal(detail);

                  return (
                    <tr
                      key={tx.id}
                      className="cursor-pointer transition-colors hover:bg-surface-subtle"
                      onClick={() => setInspectingTxId(tx.id)}
                    >
                      <td className="tabular whitespace-nowrap px-[18px] py-3.5 align-middle text-[12.5px] text-ink-muted">
                        {formatDate(tx.date)}
                      </td>

                      <td className="min-w-[200px] px-[18px] py-3.5 align-middle">
                        <div className="mb-0.5 text-[13.5px] font-semibold text-ink-primary">
                          {tx.description}
                        </div>
                        <div className="mt-1 flex items-center gap-1.5">
                          {tx.reference ? (
                            <span className="mono inline-flex items-center rounded-[6px] border border-border-subtle bg-surface-subtle px-[7px] py-0.5 text-[11px] font-medium text-ink-secondary">
                              {tx.reference}
                            </span>
                          ) : (
                            <span className="whitespace-nowrap text-[12.5px] text-ink-muted">
                              No reference
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-[18px] py-3.5 align-middle">
                        {isDetailLoading && !detail ? (
                          <div className="skeleton h-4 w-[170px]" />
                        ) : detail && detail.entries.length > 0 ? (
                          <div className="flex min-w-[210px] flex-col gap-1">
                            {detail.entries.slice(0, 2).map((entry) => {
                              const acc = accountsById.get(entry.accountId);
                              return (
                                <div
                                  key={entry.id}
                                  className="flex items-center gap-1.5 text-xs text-ink-secondary"
                                >
                                  <span
                                    className={`inline-flex h-[18px] w-6 shrink-0 items-center justify-center rounded-[4px] border text-[10px] font-bold tracking-[0.03em] ${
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
                                  <span className="mono">
                                    {formatMoney(entry.amount)}
                                  </span>
                                </div>
                              );
                            })}
                            {detail.entries.length > 2 && (
                              <span className="text-[11px] text-ink-muted">
                                +{detail.entries.length - 2} more entry line
                                {detail.entries.length - 2 === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="whitespace-nowrap text-[12.5px] text-ink-muted">
                            Click to inspect
                          </span>
                        )}
                      </td>

                      <td className="px-[18px] py-3.5 text-right align-middle">
                        {isDetailLoading && !detail ? (
                          <div className="skeleton ml-auto h-[15px] w-20" />
                        ) : detail ? (
                          <>
                            <div className="mono whitespace-nowrap text-[13.5px] font-semibold text-ink-primary">
                              {formatMoney(amount)}
                            </div>
                            <div className="mt-0.5 whitespace-nowrap text-[11px] text-ink-muted">
                              {detail.entries.length} lines
                            </div>
                          </>
                        ) : (
                          <span className="whitespace-nowrap text-[12.5px] text-ink-muted">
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
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle px-[18px] py-[13px] text-[12.5px] text-ink-muted">
          <span className="tabular">
            Showing{" "}
            <strong>
              {startItem}–{endItem}
            </strong>{" "}
            of <strong>{pagination.total}</strong> transactions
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
      />

      <DeleteTransactionModal
        transaction={deletingTx}
        onClose={() => setDeletingTx(null)}
        onConfirm={handleDeleteTransaction}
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
