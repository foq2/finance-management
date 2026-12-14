"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { accountApi, ApiClientError, transactionApi } from "../../lib/api";
import { formatDate, formatMoney, shortenId } from "../../lib/format";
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
import sharedStyles from "../accounts/accounts.module.css";
import styles from "./transactions.module.css";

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
          className={sharedStyles.primaryBtn}
          style={{ height: 34, padding: "0 11px", fontSize: 12.5 }}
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
      <header className={sharedStyles.pageHeader}>
        <div>
          <h1 className={sharedStyles.pageTitle}>Transactions</h1>
          <p className={sharedStyles.pageSubtitle}>
            Double-entry general ledger journal. Every posted transaction
            balances total debits to total credits.
          </p>
        </div>

        <div className={sharedStyles.headerActions}>
          <button
            type="button"
            className={sharedStyles.secondaryBtn}
            onClick={() => void loadTransactions()}
            disabled={loading}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={sharedStyles.primaryBtn}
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
        className={sharedStyles.kpiGrid}
        aria-label="Transaction summary"
      >
        <div className={sharedStyles.kpiCard}>
          <div className={sharedStyles.kpiLabel}>Total Transactions</div>
          <div className={`${sharedStyles.kpiValue} mono`}>{metrics.total}</div>
          <div className={sharedStyles.kpiHint}>
            Scope: {metrics.selectedAccount}
          </div>
        </div>

        <div className={sharedStyles.kpiCard}>
          <div className={sharedStyles.kpiLabel}>Journal Volume (Page)</div>
          <div className={`${sharedStyles.kpiValue} mono`}>
            {formatMoney(metrics.loadedVolume)}
          </div>
          <div className={sharedStyles.kpiHint}>
            Sum of balanced debit sides
          </div>
        </div>

        <div className={sharedStyles.kpiCard}>
          <div className={sharedStyles.kpiLabel}>Entry Lines (Page)</div>
          <div className={`${sharedStyles.kpiValue} mono`}>
            {metrics.totalLines}
          </div>
          <div className={sharedStyles.kpiHint}>
            Debit &amp; credit ledger legs
          </div>
        </div>

        <div className={sharedStyles.kpiCard}>
          <div className={sharedStyles.kpiLabel}>Ledger Integrity</div>
          <div
            className={`${sharedStyles.kpiValue} ${sharedStyles.kpiValuePositive}`}
          >
            Balanced
          </div>
          <div className={sharedStyles.kpiHint}>
            Debits equal credits on all entries
          </div>
        </div>
      </section>

      {/* Transactions Table Card */}
      <section className={sharedStyles.card}>
        <div className={sharedStyles.toolbar}>
          <div className={styles.filterRow}>
            <select
              className={styles.accountSelect}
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
                className={sharedStyles.secondaryBtn}
                style={{ height: 34, fontSize: 12.5, padding: "0 10px" }}
                onClick={() => {
                  setAccountFilter("");
                  setPage(1);
                }}
              >
                Clear account
              </button>
            )}
          </div>

          <div className={sharedStyles.searchWrap}>
            <SearchIcon size={15} className={sharedStyles.searchIcon} />
            <input
              type="search"
              className={sharedStyles.searchInput}
              placeholder="Search description, ref, account…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              aria-label="Search transactions"
            />
          </div>
        </div>

        {error && (
          <div className={sharedStyles.errorBox} role="alert">
            <div className={sharedStyles.errorBoxLeft}>
              <AlertCircleIcon size={16} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className={sharedStyles.secondaryBtn}
              style={{ height: 30, fontSize: 12 }}
              onClick={() => void loadTransactions()}
            >
              Retry
            </button>
          </div>
        )}

        <div className={sharedStyles.tableScroll}>
          {loading ? (
            <table className={sharedStyles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Journal Entries</th>
                  <th className={sharedStyles.alignRight}>Amount</th>
                  <th className={sharedStyles.alignRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 14, width: 88 }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 15, width: 200, marginBottom: 6 }}
                      />
                      <div
                        className="skeleton"
                        style={{ height: 16, width: 84 }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 14, width: 190, marginBottom: 5 }}
                      />
                      <div
                        className="skeleton"
                        style={{ height: 14, width: 170 }}
                      />
                    </td>
                    <td className={sharedStyles.alignRight}>
                      <div
                        className="skeleton"
                        style={{ height: 15, width: 86, marginLeft: "auto" }}
                      />
                    </td>
                    <td className={sharedStyles.alignRight}>
                      <div
                        className="skeleton"
                        style={{ height: 24, width: 86, marginLeft: "auto" }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : filteredTransactions.length === 0 ? (
            <div className={sharedStyles.emptyState}>
              <div className={sharedStyles.emptyIcon}>
                <ReceiptIcon size={22} />
              </div>
              <h3 className={sharedStyles.emptyTitle}>
                {searchQuery || accountFilter
                  ? "No matching transactions"
                  : "No transactions posted yet"}
              </h3>
              <p className={sharedStyles.emptyDesc}>
                {searchQuery || accountFilter
                  ? "Try clearing your search or switching the selected account filter."
                  : "Record your first double-entry transaction to start updating account balances."}
              </p>
              {searchQuery || accountFilter ? (
                <button
                  type="button"
                  className={sharedStyles.secondaryBtn}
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
                  className={sharedStyles.primaryBtn}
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
            <table className={sharedStyles.table}>
              <thead>
                <tr>
                  <th>Date</th>
                  <th>Description</th>
                  <th>Journal Entries</th>
                  <th className={sharedStyles.alignRight}>Amount</th>
                  <th className={sharedStyles.alignRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {filteredTransactions.map((tx) => {
                  const detail = detailsById[tx.id];
                  const isDetailLoading = loadingDetails[tx.id];
                  const amount = getTransactionTotal(detail);

                  return (
                    <tr
                      key={tx.id}
                      className={sharedStyles.tableRow}
                      onClick={() => setInspectingTxId(tx.id)}
                    >
                      <td className={`${sharedStyles.dateCell} tabular`}>
                        {formatDate(tx.date)}
                      </td>

                      <td className={sharedStyles.accountCell}>
                        <div className={sharedStyles.accountName}>
                          {tx.description}
                        </div>
                        <div
                          style={{
                            display: "flex",
                            alignItems: "center",
                            gap: 6,
                            marginTop: 4,
                          }}
                        >
                          {tx.reference ? (
                            <span className={`${styles.refBadge} mono`}>
                              {tx.reference}
                            </span>
                          ) : (
                            <span className={sharedStyles.dateCell}>
                              No reference
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        {isDetailLoading && !detail ? (
                          <div
                            className="skeleton"
                            style={{ height: 16, width: 170 }}
                          />
                        ) : detail && detail.entries.length > 0 ? (
                          <div className={styles.entryFlow}>
                            {detail.entries.slice(0, 2).map((entry) => {
                              const acc = accountsById.get(entry.accountId);
                              return (
                                <div
                                  key={entry.id}
                                  className={styles.entryLinePreview}
                                >
                                  <span
                                    className={`${styles.sideTag} ${
                                      entry.type === "debit"
                                        ? styles.sideDebit
                                        : styles.sideCredit
                                    }`}
                                  >
                                    {entry.type === "debit" ? "DR" : "CR"}
                                  </span>
                                  <span className={styles.entryAccountName}>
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
                              <span className={styles.moreEntriesNote}>
                                +{detail.entries.length - 2} more entry line
                                {detail.entries.length - 2 === 1 ? "" : "s"}
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className={sharedStyles.dateCell}>
                            Click to inspect
                          </span>
                        )}
                      </td>

                      <td className={sharedStyles.alignRight}>
                        {isDetailLoading && !detail ? (
                          <div
                            className="skeleton"
                            style={{
                              height: 15,
                              width: 80,
                              marginLeft: "auto",
                            }}
                          />
                        ) : detail ? (
                          <>
                            <div className={`${sharedStyles.balanceValue} mono`}>
                              {formatMoney(amount)}
                            </div>
                            <div className={sharedStyles.balanceSub}>
                              {detail.entries.length} lines
                            </div>
                          </>
                        ) : (
                          <span className={sharedStyles.dateCell}>—</span>
                        )}
                      </td>

                      <td
                        className={sharedStyles.alignRight}
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className={sharedStyles.rowActions}>
                          <button
                            type="button"
                            className={sharedStyles.iconBtn}
                            title="Inspect journal entries"
                            aria-label={`Inspect ${tx.description}`}
                            onClick={() => setInspectingTxId(tx.id)}
                          >
                            <ScaleIcon size={15} />
                          </button>
                          <button
                            type="button"
                            className={sharedStyles.iconBtn}
                            title="Edit transaction"
                            aria-label={`Edit ${tx.description}`}
                            onClick={() => void handleOpenEdit(tx)}
                          >
                            <EditIcon size={15} />
                          </button>
                          <button
                            type="button"
                            className={`${sharedStyles.iconBtn} ${sharedStyles.iconBtnDanger}`}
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
        <div className={sharedStyles.paginationBar}>
          <span className="tabular">
            Showing{" "}
            <strong>
              {startItem}–{endItem}
            </strong>{" "}
            of <strong>{pagination.total}</strong> transactions
          </span>

          <div className={sharedStyles.paginationControls}>
            <label
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <span>Rows</span>
              <select
                className={sharedStyles.pageSizeSelect}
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

            <div className={sharedStyles.pageBtnGroup}>
              <button
                type="button"
                className={sharedStyles.pageBtn}
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeftIcon size={15} />
              </button>
              <button
                type="button"
                className={sharedStyles.pageBtn}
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
          className={sharedStyles.toastStack}
          role="status"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`${sharedStyles.toast} ${
                toast.tone === "error" ? sharedStyles.toastError : ""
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
