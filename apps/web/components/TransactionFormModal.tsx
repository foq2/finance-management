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
  AlertCircleIcon,
  CheckIcon,
  CloseIcon,
  PlusIcon,
  TrashIcon,
} from "./icons";
import sharedStyles from "../app/accounts/accounts.module.css";
import txStyles from "../app/transactions/transactions.module.css";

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
      className={sharedStyles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className={`${sharedStyles.modal} ${txStyles.modalWide}`}>
        <div className={sharedStyles.modalHeader}>
          <div>
            <h2 id="tx-modal-title" className={sharedStyles.modalTitle}>
              {isEditing ? "Edit Journal Transaction" : "Record Transaction"}
            </h2>
            <p className={sharedStyles.modalSubtitle}>
              Post balanced debit and credit entries across your accounts.
            </p>
          </div>
          <button
            type="button"
            className={sharedStyles.iconBtn}
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className={sharedStyles.modalBody}>
            {error && (
              <div
                className={sharedStyles.errorBox}
                style={{ margin: 0 }}
                role="alert"
              >
                <div className={sharedStyles.errorBoxLeft}>
                  <AlertCircleIcon size={16} />
                  <span>{error}</span>
                </div>
              </div>
            )}

            <div className={txStyles.metaGrid}>
              <div className={sharedStyles.formField}>
                <label className={sharedStyles.formLabel} htmlFor="tx-date">
                  Date<span className={sharedStyles.requiredMark}>*</span>
                </label>
                <input
                  id="tx-date"
                  type="date"
                  className={`${sharedStyles.formInput} mono`}
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className={sharedStyles.formField}>
                <label className={sharedStyles.formLabel} htmlFor="tx-desc">
                  Description
                  <span className={sharedStyles.requiredMark}>*</span>
                </label>
                <input
                  id="tx-desc"
                  type="text"
                  autoFocus
                  className={sharedStyles.formInput}
                  placeholder="e.g., Monthly rent payment, Grocery run"
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  disabled={submitting}
                />
              </div>

              <div className={sharedStyles.formField}>
                <label className={sharedStyles.formLabel} htmlFor="tx-ref">
                  Reference
                </label>
                <input
                  id="tx-ref"
                  type="text"
                  className={`${sharedStyles.formInput} mono`}
                  placeholder="INV-1001"
                  value={reference}
                  onChange={(e) => setReference(e.target.value)}
                  disabled={submitting}
                />
              </div>
            </div>

            <div className={txStyles.entriesSection}>
              <div className={txStyles.entriesHeader}>
                <span className={sharedStyles.formLabel}>
                  Journal Entries ({entries.length})
                  <span className={sharedStyles.requiredMark}>*</span>
                </span>
                <button
                  type="button"
                  className={sharedStyles.secondaryBtn}
                  style={{ height: 30, fontSize: 12, padding: "0 10px" }}
                  onClick={addEntryLine}
                  disabled={submitting}
                >
                  <PlusIcon size={13} />
                  <span>Add Entry Line</span>
                </button>
              </div>

              <div className={txStyles.entriesList}>
                {entries.map((line, index) => (
                  <div key={line.key} className={txStyles.entryRowCard}>
                    <select
                      className={txStyles.compactSelect}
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
                      className={txStyles.sideToggle}
                      role="radiogroup"
                      aria-label={`Entry side for line ${index + 1}`}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={line.type === "debit"}
                        className={`${txStyles.sideToggleBtn} ${
                          line.type === "debit"
                            ? txStyles.sideToggleDebitActive
                            : ""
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
                        className={`${txStyles.sideToggleBtn} ${
                          line.type === "credit"
                            ? txStyles.sideToggleCreditActive
                            : ""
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
                      className={`${txStyles.compactInput} mono`}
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
                      className={txStyles.compactInput}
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
                      className={`${sharedStyles.iconBtn} ${sharedStyles.iconBtnDanger}`}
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
                className={`${txStyles.balanceSummaryBar} ${
                  balanceStats.isBalanced
                    ? txStyles.balanceSummaryOk
                    : hasDiff
                      ? txStyles.balanceSummaryError
                      : ""
                }`}
              >
                <div className={txStyles.balanceTotals}>
                  <div className={txStyles.balanceTotalItem}>
                    <span className={txStyles.balanceTotalLabel}>
                      Total Debits
                    </span>
                    <span className={`${txStyles.balanceTotalValue} mono`}>
                      {formatMoney(balanceStats.totalDebit)}
                    </span>
                  </div>
                  <div className={txStyles.balanceTotalItem}>
                    <span className={txStyles.balanceTotalLabel}>
                      Total Credits
                    </span>
                    <span className={`${txStyles.balanceTotalValue} mono`}>
                      {formatMoney(balanceStats.totalCredit)}
                    </span>
                  </div>
                  <div className={txStyles.balanceTotalItem}>
                    <span className={txStyles.balanceTotalLabel}>
                      Difference
                    </span>
                    <span className={`${txStyles.balanceTotalValue} mono`}>
                      {formatMoney(Math.abs(balanceStats.diff))}
                    </span>
                  </div>
                </div>

                <div className={txStyles.balanceStatusGroup}>
                  {hasDiff && (
                    <button
                      type="button"
                      className={txStyles.autoBalanceBtn}
                      onClick={handleAutoBalance}
                      disabled={submitting}
                    >
                      Auto-Balance
                    </button>
                  )}

                  {balanceStats.isBalanced ? (
                    <span
                      className={`${txStyles.balanceStatusPill} ${txStyles.balanceStatusPillOk}`}
                    >
                      <CheckIcon size={13} />
                      Balanced
                    </span>
                  ) : (
                    <span
                      className={`${txStyles.balanceStatusPill} ${txStyles.balanceStatusPillErr}`}
                    >
                      <AlertCircleIcon size={13} />
                      {hasDiff ? "Unbalanced" : "Enter amounts"}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          <div className={sharedStyles.modalFooter}>
            <button
              type="button"
              className={sharedStyles.secondaryBtn}
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={sharedStyles.primaryBtn}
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
