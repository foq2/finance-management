"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  ACCOUNT_TYPE_META,
  type Account,
  type CreateTransactionBody,
  type EntryType,
  type TransactionDetail,
  type UpdateTransactionBody,
} from "../lib/types";
import { ApiClientError } from "../lib/api";
import { formatMoney } from "../lib/format";
import {
  btnIcon,
  btnIconDanger,
  btnPrimary,
  btnSecondary,
  formInput,
} from "../lib/ui";
import {
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  PlusIcon,
  TrashIcon,
} from "./icons";

interface DraftEntry {
  key: string;
  accountId: string;
  type: EntryType;
  amount: string;
  description: string;
}

interface TransactionFormModalProps {
  open: boolean;
  transaction: TransactionDetail | null;
  accounts: Account[];
  onClose: () => void;
  onSubmit: (
    payload: CreateTransactionBody | UpdateTransactionBody,
    editingId?: string,
  ) => Promise<void>;
}

const EPSILON = 1e-6;

function toDateInputValue(iso?: string): string {
  const d = iso ? new Date(iso) : new Date();
  if (Number.isNaN(d.getTime())) return new Date().toISOString().slice(0, 10);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function makeDraftKey(): string {
  return `line-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
}

const compactFieldClass =
  "h-9 w-full rounded-[6px] border border-border-default bg-surface px-2.5 text-[13px] text-ink-primary outline-none transition-[border-color,box-shadow] focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-primary-ring)]";

export function TransactionFormModal({
  open,
  transaction,
  accounts,
  onClose,
  onSubmit,
}: TransactionFormModalProps) {
  const isEditing = Boolean(transaction);

  const [date, setDate] = useState(toDateInputValue());
  const [description, setDescription] = useState("");
  const [reference, setReference] = useState("");
  const [entries, setEntries] = useState<DraftEntry[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);

    if (transaction) {
      setDate(toDateInputValue(transaction.date));
      setDescription(transaction.description);
      setReference(transaction.reference ?? "");
      setEntries(
        transaction.entries.length >= 2
          ? transaction.entries.map((e) => ({
              key: e.id || makeDraftKey(),
              accountId: e.accountId,
              type: e.type,
              amount: String(Number(e.amount)),
              description: e.description ?? "",
            }))
          : [
              {
                key: makeDraftKey(),
                accountId: accounts[0]?.id ?? "",
                type: "debit",
                amount: "",
                description: "",
              },
              {
                key: makeDraftKey(),
                accountId: accounts[1]?.id ?? accounts[0]?.id ?? "",
                type: "credit",
                amount: "",
                description: "",
              },
            ],
      );
    } else {
      setDate(toDateInputValue());
      setDescription("");
      setReference("");
      setEntries([
        {
          key: makeDraftKey(),
          accountId: accounts[0]?.id ?? "",
          type: "debit",
          amount: "",
          description: "",
        },
        {
          key: makeDraftKey(),
          accountId: accounts[1]?.id ?? accounts[0]?.id ?? "",
          type: "credit",
          amount: "",
          description: "",
        },
      ]);
    }
  }, [open, transaction, accounts]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, submitting, onClose]);

  const balanceStats = useMemo(() => {
    let totalDebit = 0;
    let totalCredit = 0;
    let allPositive = entries.length >= 2;

    for (const line of entries) {
      const val = Number(line.amount);
      if (!Number.isFinite(val) || val <= 0) {
        allPositive = false;
        continue;
      }
      if (line.type === "debit") totalDebit += val;
      else totalCredit += val;
    }

    const diff = totalDebit - totalCredit;
    const isBalanced =
      entries.length >= 2 &&
      allPositive &&
      totalDebit > 0 &&
      Math.abs(diff) <= EPSILON;

    return { totalDebit, totalCredit, diff, isBalanced, allPositive };
  }, [entries]);

  if (!open) return null;

  function updateEntry(key: string, patch: Partial<DraftEntry>) {
    setEntries((prev) =>
      prev.map((item) => (item.key === key ? { ...item, ...patch } : item)),
    );
  }

  function addEntryLine() {
    const suggestedType: EntryType =
      balanceStats.diff > EPSILON ? "credit" : "debit";
    setEntries((prev) => [
      ...prev,
      {
        key: makeDraftKey(),
        accountId: accounts[0]?.id ?? "",
        type: suggestedType,
        amount: "",
        description: "",
      },
    ]);
  }

  function removeEntryLine(key: string) {
    if (entries.length <= 2) return;
    setEntries((prev) => prev.filter((item) => item.key !== key));
  }

  function handleAutoBalance() {
    const absDiff = Math.abs(balanceStats.diff);
    if (absDiff <= EPSILON) return;

    const neededType: EntryType = balanceStats.diff > 0 ? "credit" : "debit";
    const emptyIdx = entries.findIndex(
      (line) => !line.amount || Number(line.amount) <= 0,
    );

    if (emptyIdx !== -1) {
      setEntries((prev) =>
        prev.map((item, idx) =>
          idx === emptyIdx
            ? { ...item, type: neededType, amount: absDiff.toFixed(2) }
            : item,
        ),
      );
      return;
    }

    setEntries((prev) => [
      ...prev,
      {
        key: makeDraftKey(),
        accountId: accounts[0]?.id ?? "",
        type: neededType,
        amount: absDiff.toFixed(2),
        description: "",
      },
    ]);
  }

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    if (!date) {
      setError("Transaction date is required.");
      return;
    }
    if (!description.trim()) {
      setError("Transaction description is required.");
      return;
    }
    if (entries.length < 2) {
      setError("Double-entry transactions require at least 2 entry lines.");
      return;
    }

    for (let i = 0; i < entries.length; i += 1) {
      const line = entries[i]!;
      if (!line.accountId) {
        setError(`Please select an account for entry line #${i + 1}.`);
        return;
      }
      const amt = Number(line.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        setError(`Entry line #${i + 1} must have an amount greater than 0.`);
        return;
      }
    }

    if (!balanceStats.isBalanced) {
      setError(
        `Debits (${formatMoney(balanceStats.totalDebit)}) must equal Credits (${formatMoney(balanceStats.totalCredit)}).`,
      );
      return;
    }

    setSubmitting(true);
    try {
      const isoDate = new Date(`${date}T12:00:00.000Z`).toISOString();
      const payload: CreateTransactionBody = {
        date: isoDate,
        description: description.trim(),
        ...(reference.trim() ? { reference: reference.trim() } : {}),
        entries: entries.map((line) => ({
          accountId: line.accountId,
          type: line.type,
          amount: Number(line.amount),
          ...(line.description.trim()
            ? { description: line.description.trim() }
            : {}),
        })),
      };
      await onSubmit(payload, transaction?.id);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to save transaction. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const hasDiff = Math.abs(balanceStats.diff) > EPSILON;

  return (
    <div
      className="fixed inset-0 z-60 flex animate-fade-in items-center justify-center bg-slate-900/48 p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[740px] animate-slide-up overflow-y-auto rounded-[18px] border border-border-subtle bg-surface shadow-[var(--shadow-lg)]">
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
          <div>
            <h2
              id="tx-modal-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
            >
              {isEditing ? "Edit Journal Transaction" : "Record Transaction"}
            </h2>
            <p className="mt-[3px] text-[13px] text-ink-muted">
              Post balanced debit and credit entries across your accounts.
            </p>
          </div>
          <button
            type="button"
            className={btnIcon}
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className="flex flex-col gap-4 px-[22px] py-5">
            {error && (
              <div
                className="flex items-center justify-between gap-3 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] text-danger"
                role="alert"
              >
                <div className="flex items-center gap-[9px]">
                  <AlertCircleIcon size={16} />
                  <span>{error}</span>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 md:grid-cols-[165px_1fr_160px]">
              <div className="flex flex-col gap-1.5">
                <label
                  className="text-[13px] font-medium text-ink-primary"
                  htmlFor="tx-date"
                >
                  Date<span className="ml-0.5 text-danger">*</span>
                </label>
                <input
                  id="tx-date"
                  type="date"
                  className={`${formInput} mono`}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  className="text-[13px] font-medium text-ink-primary"
                  htmlFor="tx-desc"
                >
                  Description
                  <span className="ml-0.5 text-danger">*</span>
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  autoFocus
                  className={formInput}
                  placeholder="e.g., Monthly rent payment, Grocery run"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className="flex flex-col gap-1.5">
                <label
                  className="text-[13px] font-medium text-ink-primary"
                  htmlFor="tx-ref"
                >
                  Reference
                </label>
                <input
                  id="tx-ref"
                  type="text"
                  className={`${formInput} mono`}
                  placeholder="INV-1001"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <div className="flex items-center justify-between gap-2.5">
                <span className="text-[13px] font-medium text-ink-primary">
                  Journal Entries ({entries.length})
                  <span className="ml-0.5 text-danger">*</span>
                </span>
                <button
                  type="button"
                  className={`${btnSecondary} !h-[30px] !px-2.5 !text-xs`}
                  onClick={addEntryLine}
                  disabled={submitting}
                >
                  <PlusIcon size={13} />
                  <span>Add Entry Line</span>
                </button>
              </div>

              <div className="flex flex-col gap-2.5">
                {entries.map((line, index) => (
                  <div
                    key={line.key}
                    className="grid grid-cols-2 items-center gap-2 rounded-[10px] border border-border-subtle bg-surface-subtle p-2.5 md:grid-cols-[minmax(170px,1.4fr)_128px_124px_minmax(110px,1fr)_34px]"
                  >
                    <select
                      className={`${compactFieldClass} col-span-2 md:col-span-1`}
                      value={line.accountId}
                      onChange={(e) =>
                        updateEntry(line.key, { accountId: e.target.value })
                      }
                      disabled={submitting}
                      aria-label={`Account for line ${index + 1}`}
                    >
                      <option value="">Select account…</option>
                      {accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {acc.name} ({ACCOUNT_TYPE_META[acc.type].label})
                        </option>
                      ))}
                    </select>

                    <div
                      className="grid h-9 grid-cols-2 rounded-[6px] border border-border-default bg-surface p-0.5"
                      role="radiogroup"
                      aria-label={`Entry side for line ${index + 1}`}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={line.type === "debit"}
                        className={`rounded-[4px] border-none text-xs font-semibold transition-colors ${
                          line.type === "debit"
                            ? "bg-[var(--type-asset-bg)] text-[var(--type-asset-fg)]"
                            : "bg-transparent text-ink-muted"
                        }`}
                        onClick={() => updateEntry(line.key, { type: "debit" })}
                        disabled={submitting}
                      >
                        Debit
                      </button>
                      <button
                        type="button"
                        role="radio"
                        aria-checked={line.type === "credit"}
                        className={`rounded-[4px] border-none text-xs font-semibold transition-colors ${
                          line.type === "credit"
                            ? "bg-[var(--type-liability-bg)] text-[var(--type-liability-fg)]"
                            : "bg-transparent text-ink-muted"
                        }`}
                        onClick={() =>
                          updateEntry(line.key, { type: "credit" })
                        }
                        disabled={submitting}
                      >
                        Credit
                      </button>
                    </div>

                    <input
                      type="number"
                      step="0.01"
                      min="0"
                      className={`${compactFieldClass} mono`}
                      placeholder="0.00"
                      value={line.amount}
                      onChange={(e) =>
                        updateEntry(line.key, { amount: e.target.value })
                      }
                      disabled={submitting}
                      aria-label={`Amount for line ${index + 1}`}
                    />

                    <input
                      type="text"
                      className={`${compactFieldClass} col-span-2 md:col-span-1`}
                      placeholder="Line note (optional)"
                      value={line.description}
                      onChange={(e) =>
                        updateEntry(line.key, { description: e.target.value })
                      }
                      disabled={submitting}
                      aria-label={`Note for line ${index + 1}`}
                    />

                    <button
                      type="button"
                      className={btnIconDanger}
                      onClick={() => removeEntryLine(line.key)}
                      disabled={submitting || entries.length <= 2}
                      title={
                        entries.length <= 2
                          ? "Minimum 2 lines required"
                          : "Remove line"
                      }
                      aria-label={`Remove line ${index + 1}`}
                    >
                      <TrashIcon size={14} />
                    </button>
                  </div>
                ))}
              </div>

              {/* Live Double-Entry Balance Bar */}
              <div
                className={`flex flex-wrap items-center justify-between gap-3 rounded-[10px] border px-3.5 py-3 ${
                  balanceStats.isBalanced
                    ? "border-success-border bg-success-soft"
                    : hasDiff
                      ? "border-danger-border bg-danger-soft"
                      : "border-border-subtle bg-surface-subtle"
                }`}
              >
                <div className="flex flex-wrap items-center gap-[18px]">
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                      Total Debits
                    </span>
                    <span className="mono text-sm font-semibold text-ink-primary">
                      {formatMoney(balanceStats.totalDebit)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                      Total Credits
                    </span>
                    <span className="mono text-sm font-semibold text-ink-primary">
                      {formatMoney(balanceStats.totalCredit)}
                    </span>
                  </div>
                  <div className="flex flex-col gap-0.5">
                    <span className="text-[10.5px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                      Difference
                    </span>
                    <span className="mono text-sm font-semibold text-ink-primary">
                      {formatMoney(Math.abs(balanceStats.diff))}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  {hasDiff && (
                    <button
                      type="button"
                      className="h-7 rounded-[6px] border border-border-default bg-surface px-2.5 text-xs font-medium text-ink-primary hover:border-accent hover:text-accent"
                      onClick={handleAutoBalance}
                      disabled={submitting}
                    >
                      Auto-Balance
                    </button>
                  )}

                  {balanceStats.isBalanced ? (
                    <span className="inline-flex items-center gap-[5px] rounded-full border border-success-border bg-white px-2.5 py-1 text-xs font-semibold text-[var(--type-asset-fg)]">
                      <CheckIcon size={13} />
                      Balanced
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-[5px] rounded-full border border-danger-border bg-white px-2.5 py-1 text-xs font-semibold text-danger">
                      <AlertCircleIcon size={13} />
                      {hasDiff ? "Unbalanced" : "Enter amounts"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle bg-surface-subtle px-[22px] py-3.5">
            <button
              type="button"
              className={btnSecondary}
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={btnPrimary}
              disabled={submitting || !balanceStats.isBalanced}
            >
              {submitting ? (
                <>
                  <span className="spinner" />
                  <span>{isEditing ? "Saving…" : "Posting…"}</span>
                </>
              ) : (
                <span>
                  {isEditing ? "Save Transaction" : "Post Transaction"}
                </span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
