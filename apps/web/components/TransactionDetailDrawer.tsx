"use client";

import { useEffect } from "react";
import {
  ACCOUNT_TYPE_META,
  type Account,
  type TransactionDetail,
} from "../lib/types";
import { formatDate, formatDateTime, formatMoney, shortenId } from "../lib/format";
import {
  ACCOUNT_TYPE_BADGE,
  btnDanger,
  btnIcon,
  btnSecondary,
} from "../lib/ui";
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  EditIcon,
  TrashIcon,
} from "./icons";

interface TransactionDetailDrawerProps {
  transaction: TransactionDetail | null;
  accountsById: Map<string, Account>;
  loading: boolean;
  onClose: () => void;
  onEdit: (tx: TransactionDetail) => void;
  onDelete: (tx: TransactionDetail) => void;
  onCopy: (text: string, label: string) => void;
}

export function TransactionDetailDrawer({
  transaction,
  accountsById,
  loading,
  onClose,
  onEdit,
  onDelete,
  onCopy,
}: TransactionDetailDrawerProps) {
  useEffect(() => {
    if (!transaction) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [transaction, onClose]);

  if (!transaction) return null;

  let totalDebit = 0;
  let totalCredit = 0;
  for (const entry of transaction.entries) {
    const val = Number(entry.amount) || 0;
    if (entry.type === "debit") totalDebit += val;
    else totalCredit += val;
  }

  return (
    <div
      className="fixed inset-0 z-55 flex animate-fade-in justify-end bg-slate-900/42 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-[520px] animate-slide-in-right flex-col border-l border-border-subtle bg-surface shadow-[var(--shadow-lg)]">
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
          <div>
            <h2
              id="tx-drawer-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
            >
              {transaction.description}
            </h2>
            <p className="mt-[3px] text-[13px] text-ink-muted">
              Posted on {formatDate(transaction.date)}
              {transaction.reference ? ` · Ref ${transaction.reference}` : ""}
            </p>
          </div>
          <button
            type="button"
            className={btnIcon}
            onClick={onClose}
            aria-label="Close drawer"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-[22px] py-5">
          <section className="rounded-[14px] bg-dark p-5 text-white">
            <div className="mb-2.5 flex items-center justify-between">
              <span className="text-xs uppercase tracking-[0.05em] text-slate-400">
                Journal Total
              </span>
              <span className="inline-flex items-center gap-1 rounded-full border border-teal-300/24 bg-teal-500/16 px-2 py-0.5 text-[11px] font-medium text-teal-200">
                <CheckIcon size={11} />
                Balanced ({transaction.entries.length} lines)
              </span>
            </div>
            <div className="mono mb-4 text-[30px] font-semibold tracking-[-0.03em]">
              {formatMoney(totalDebit)}
            </div>
            <div className="grid grid-cols-2 gap-3 border-t border-slate-400/18 pt-3.5">
              <div>
                <div className="mb-1 text-[11px] text-slate-400">
                  Total Debits
                </div>
                <div className="mono text-[15px] font-semibold text-slate-50">
                  {formatMoney(totalDebit)}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[11px] text-slate-400">
                  Total Credits
                </div>
                <div className="mono text-[15px] font-semibold text-slate-50">
                  {formatMoney(totalCredit)}
                </div>
              </div>
            </div>
          </section>

          <section>
            <div className="mb-2.5 text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
              Double-Entry Ledger Lines
            </div>
            {loading ? (
              <div className="skeleton h-[110px] w-full" />
            ) : (
              <div className="overflow-hidden rounded-[10px] border border-border-subtle">
                <table className="w-full border-collapse text-[12.5px]">
                  <thead>
                    <tr className="border-b border-border-subtle bg-surface-subtle text-left text-[11px] font-semibold uppercase tracking-[0.04em] text-ink-muted">
                      <th className="px-3 py-[9px]">Account</th>
                      <th className="whitespace-nowrap px-3 py-[9px] text-right">
                        Debit
                      </th>
                      <th className="whitespace-nowrap px-3 py-[9px] text-right">
                        Credit
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border-subtle">
                    {transaction.entries.map((entry) => {
                      const acc = accountsById.get(entry.accountId);
                      return (
                        <tr key={entry.id}>
                          <td className="px-3 py-2.5 align-top">
                            <div className="font-semibold text-ink-primary">
                              {acc ? acc.name : shortenId(entry.accountId)}
                            </div>
                            {acc && (
                              <span
                                className={`mt-1 inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-[7px] py-[1px] text-[10.5px] font-medium ${ACCOUNT_TYPE_BADGE[acc.type]}`}
                              >
                                {ACCOUNT_TYPE_META[acc.type].label}
                              </span>
                            )}
                            {entry.description && (
                              <div className="mt-0.5 text-[11.5px] text-ink-muted">
                                {entry.description}
                              </div>
                            )}
                          </td>
                          <td className="mono whitespace-nowrap px-3 py-2.5 text-right align-top">
                            {entry.type === "debit"
                              ? formatMoney(entry.amount)
                              : "—"}
                          </td>
                          <td className="mono whitespace-nowrap px-3 py-2.5 text-right align-top">
                            {entry.type === "credit"
                              ? formatMoney(entry.amount)
                              : "—"}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border-subtle bg-surface-subtle font-semibold">
                      <td className="px-3 py-2.5">Totals</td>
                      <td className="mono whitespace-nowrap px-3 py-2.5 text-right">
                        {formatMoney(totalDebit)}
                      </td>
                      <td className="mono whitespace-nowrap px-3 py-2.5 text-right">
                        {formatMoney(totalCredit)}
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            )}
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1 border-b border-border-subtle pb-3">
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                Transaction ID
              </span>
              <div>
                <button
                  type="button"
                  className="mono inline-flex items-center gap-[5px] rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-[3px] text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                  onClick={() => onCopy(transaction.id, "Transaction ID")}
                >
                  <span>{transaction.id}</span>
                  <CopyIcon size={12} />
                </button>
              </div>
            </div>

            {transaction.reference && (
              <div className="flex flex-col gap-1 border-b border-border-subtle pb-3">
                <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                  Reference
                </span>
                <span className="mono break-words text-[13.5px] text-ink-primary">
                  {transaction.reference}
                </span>
              </div>
            )}

            <div className="flex flex-col gap-1 border-b border-border-subtle pb-3">
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                Created
              </span>
              <span className="tabular break-words text-[13.5px] text-ink-primary">
                {formatDateTime(transaction.createdAt)}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                Last Updated
              </span>
              <span className="tabular break-words text-[13.5px] text-ink-primary">
                {formatDateTime(transaction.updatedAt)}
              </span>
            </div>
          </section>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle bg-surface-subtle px-[22px] py-3.5">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => {
              onClose();
              onEdit(transaction);
            }}
          >
            <EditIcon size={15} />
            <span>Edit</span>
          </button>
          <button
            type="button"
            className={btnDanger}
            onClick={() => {
              onClose();
              onDelete(transaction);
            }}
          >
            <TrashIcon size={15} />
            <span>Delete</span>
          </button>
        </div>
      </aside>
    </div>
  );
}
