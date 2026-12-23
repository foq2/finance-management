"use client";

import { useMemo, useState, type FormEvent } from "react";
import Link from "next/link";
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
import { DialogShell } from "./DialogShell";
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

function buildInitialEntries(
  transaction: TransactionDetail | null,
  accounts: Account[],
): DraftEntry[] {
  if (transaction && transaction.entries.length >= 2) {
    return transaction.entries.map((e) => ({
      key: e.id || makeDraftKey(),
      accountId: e.accountId,
      type: e.type,
      amount: String(Number(e.amount)),
      description: e.description ?? "",
    }));
  }
  return [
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
  ];
}

const compactFieldClass =
  "h-9 w-full rounded-[8px] border border-border-default bg-surface px-2.5 text-[13px] text-ink-primary transition-[border-color,box-shadow] placeholder:text-ink-muted/75 hover:border-border-strong focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none disabled:bg-surface-subtle";

function TransactionFormContent({
  transaction,
  accounts,
  onClose,
  onSubmit,
}: Omit<TransactionFormModalProps, "open">) {
  const isEditing = Boolean(transaction);

  const [date, setDate] = useState(() => toDateInputValue(transaction?.date));
  const [description, setDescription] = useState(
    () => transaction?.description ?? "",
  );
  const [reference, setReference] = useState(
    () => transaction?.reference ?? "",
  );
  const [entries, setEntries] = useState<DraftEntry[]>(() =>
    buildInitialEntries(transaction, accounts),
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        setError(`Select an account for entry line ${i + 1}.`);
        return;
      }
      const amt = Number(line.amount);
      if (!Number.isFinite(amt) || amt <= 0) {
        setError(`Entry line ${i + 1} must have an amount greater than 0.`);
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
    <DialogShell
      open
      onClose={onClose}
      canClose={!submitting}
      labelledBy="tx-modal-title"
      maxWidthClass="max-w-[760px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
        <div>
          <h2
            id="tx-modal-title"
            className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
          >
            {isEditing ? "Edit transaction" : "New transaction"}
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            Post balanced debit and credit lines across your accounts.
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
              className="flex items-start gap-2.5 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] text-danger"
              role="alert"
            >
              <AlertCircleIcon size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {accounts.length === 0 && (
            <div className="rounded-[10px] border border-warning-border bg-warning-soft px-3.5 py-3 text-[13px] text-warning">
              You need at least one account before posting a transaction.{" "}
              <Link
                href="/accounts"
                className="font-semibold underline"
                onClick={onClose}
              >
                Create an account
              </Link>
              .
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
                className={`${formInput} tabular`}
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
                Journal lines ({entries.length})
                <span className="ml-0.5 text-danger">*</span>
              </span>
              <button
                type="button"
                className={`${btnSecondary} !h-[30px] !px-2.5 !text-xs`}
                onClick={addEntryLine}
                disabled={submitting}
              >
                <PlusIcon size={13} />
                <span>Add line</span>
              </button>
            </div>

            {/* Desktop Column Labels */}
            <div className="hidden px-2.5 text-[11.5px] font-medium text-ink-muted md:grid md:grid-cols-[minmax(175px,1.4fr)_128px_124px_minmax(110px,1fr)_32px] md:gap-2">
              <span>Account</span>
              <span>Side</span>
              <span>Amount</span>
              <span>Line note</span>
              <span />
            </div>

            <div className="flex flex-col gap-2">
              {entries.map((line, index) => (
                <div
                  key={line.key}
                  className="flex flex-col gap-2 rounded-[10px] border border-border-subtle bg-surface-subtle p-3 md:grid md:grid-cols-[minmax(175px,1.4fr)_128px_124px_minmax(110px,1fr)_32px] md:items-center md:p-2.5"
                >
                  <div className="flex items-center justify-between md:hidden">
                    <span className="text-[12px] font-medium text-ink-muted">
                      Line {index + 1}
                    </span>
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

                  <select
                    className={compactFieldClass}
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

                  <div className="grid grid-cols-2 gap-2 md:contents">
                    <div
                      className="grid h-9 grid-cols-2 rounded-[8px] border border-border-default bg-surface p-0.5"
                      role="radiogroup"
                      aria-label={`Entry side for line ${index + 1}`}
                    >
                      <button
                        type="button"
                        role="radio"
                        aria-checked={line.type === "debit"}
                        className={`rounded-[6px] text-xs font-semibold transition-colors ${
                          line.type === "debit"
                            ? "bg-[var(--type-asset-bg)] text-[var(--type-asset-fg)]"
                            : "text-ink-muted hover:text-ink-primary"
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
                        className={`rounded-[6px] text-xs font-semibold transition-colors ${
                          line.type === "credit"
                            ? "bg-[var(--type-liability-bg)] text-[var(--type-liability-fg)]"
                            : "text-ink-muted hover:text-ink-primary"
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
                      className={`${compactFieldClass} tabular text-right`}
                      placeholder="0.00"
                      value={line.amount}
                      onChange={(e) =>
                        updateEntry(line.key, { amount: e.target.value })
                      }
                      disabled={submitting}
                      aria-label={`Amount for line ${index + 1}`}
                    />
                  </div>

                  <input
                    type="text"
                    className={compactFieldClass}
                    placeholder="Optional note"
                    value={line.description}
                    onChange={(e) =>
                      updateEntry(line.key, { description: e.target.value })
                    }
                    disabled={submitting}
                    aria-label={`Note for line ${index + 1}`}
                  />

                  <button
                    type="button"
                    className={`${btnIconDanger} hidden md:inline-flex`}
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
              className={`flex flex-wrap items-center justify-between gap-3 rounded-[10px] border px-4 py-3 ${
                balanceStats.isBalanced
                  ? "border-success-border bg-success-soft"
                  : hasDiff
                    ? "border-danger-border bg-danger-soft"
                    : "border-border-subtle bg-surface-subtle"
              }`}
            >
              <div className="flex flex-wrap items-center gap-5">
                <div className="flex flex-col">
                  <span className="text-[11.5px] font-medium text-ink-muted">
                    Total debits
                  </span>
                  <span className="tabular text-[14.5px] font-semibold text-ink-primary">
                    {formatMoney(balanceStats.totalDebit)}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11.5px] font-medium text-ink-muted">
                    Total credits
                  </span>
                  <span className="tabular text-[14.5px] font-semibold text-ink-primary">
                    {formatMoney(balanceStats.totalCredit)}
                  </span>
                </div>
                <div className="flex flex-col">
                  <span className="text-[11.5px] font-medium text-ink-muted">
                    Difference
                  </span>
                  <span
                    className={`tabular text-[14.5px] font-semibold ${
                      hasDiff ? "text-danger" : "text-ink-primary"
                    }`}
                  >
                    {formatMoney(Math.abs(balanceStats.diff))}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-2">
                {hasDiff && (
                  <button
                    type="button"
                    className="h-7 rounded-[7px] border border-border-default bg-surface px-2.5 text-[12px] font-medium text-ink-primary transition-colors hover:border-accent hover:text-accent"
                    onClick={handleAutoBalance}
                    disabled={submitting}
                  >
                    Auto-balance
                  </button>
                )}

                {balanceStats.isBalanced ? (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-success-border bg-surface px-2.5 py-1 text-[12px] font-semibold text-success">
                    <CheckIcon size={13} />
                    Balanced
                  </span>
                ) : (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-danger-border bg-surface px-2.5 py-1 text-[12px] font-semibold text-danger">
                    <AlertCircleIcon size={13} />
                    {hasDiff ? "Out of balance" : "Enter amounts"}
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
                {isEditing ? "Save transaction" : "Post transaction"}
              </span>
            )}
          </button>
        </div>
      </form>
    </DialogShell>
  );
}

export function TransactionFormModal({
  open,
  ...props
}: TransactionFormModalProps) {
  if (!open) return null;
  return (
    <TransactionFormContent
      key={props.transaction?.id ?? "new-transaction"}
      {...props}
    />
  );
}
