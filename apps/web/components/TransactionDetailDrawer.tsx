"use client";

import {
  ACCOUNT_TYPE_META,
  type Account,
  type TransactionDetail,
} from "../lib/types";
import {
  formatDate,
  formatDateTime,
  formatMoney,
  shortenId,
} from "../lib/format";
import {
  ACCOUNT_TYPE_BADGE,
  btnDanger,
  btnIcon,
  btnSecondary,
  tableHeadRow,
} from "../lib/ui";
import { DialogShell } from "./DialogShell";
import {
  AlertCircleIcon,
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
  onFilterByAccount?: (accountId: string) => void;
}

export function TransactionDetailDrawer({
  transaction,
  accountsById,
  loading,
  onClose,
  onEdit,
  onDelete,
  onCopy,
  onFilterByAccount,
}: TransactionDetailDrawerProps) {
  if (!transaction) return null;

  let totalDebit = 0;
  let totalCredit = 0;
  for (const entry of transaction.entries) {
    const val = Number(entry.amount) || 0;
    if (entry.type === "debit") totalDebit += val;
    else totalCredit += val;
  }

  const isBalanced =
    transaction.entries.length >= 2 &&
    Math.abs(totalDebit - totalCredit) <= 1e-6;

  return (
    <DialogShell
      open={Boolean(transaction)}
      onClose={onClose}
      labelledBy="tx-drawer-title"
      variant="drawer"
      maxWidthClass="max-w-[520px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
        <div className="min-w-0">
          <h2
            id="tx-drawer-title"
            className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
          >
            {transaction.description}
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            Posted on {formatDate(transaction.date)}
            {transaction.reference ? ` · Ref ${transaction.reference}` : ""}
          </p>
        </div>
        <button
          type="button"
          className={btnIcon}
          onClick={onClose}
          aria-label="Close inspector"
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-[22px] py-5">
        <section className="rounded-[14px] border border-border-subtle bg-surface-subtle p-5">
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ink-muted">
              Journal total
            </span>
            {loading && transaction.entries.length === 0 ? (
              <span className="text-[12px] text-ink-muted">Loading…</span>
            ) : isBalanced ? (
              <span className="inline-flex items-center gap-1 rounded-full border border-success-border bg-success-soft px-2.5 py-0.5 text-[11.5px] font-medium text-success">
                <CheckIcon size={12} />
                Balanced ({transaction.entries.length} lines)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full border border-danger-border bg-danger-soft px-2.5 py-0.5 text-[11.5px] font-medium text-danger">
                <AlertCircleIcon size={12} />
                Unbalanced
              </span>
            )}
          </div>

          <div className="tabular mb-4 text-[30px] font-semibold tracking-[-0.03em] text-ink-primary">
            {formatMoney(totalDebit)}
          </div>

          <div className="grid grid-cols-2 gap-3 border-t border-border-subtle pt-3.5">
            <div>
              <div className="mb-0.5 text-[12px] text-ink-muted">
                Total debits
              </div>
              <div className="tabular text-[15px] font-semibold text-[var(--type-asset-fg)]">
                {formatMoney(totalDebit)}
              </div>
            </div>
            <div>
              <div className="mb-0.5 text-[12px] text-ink-muted">
                Total credits
              </div>
              <div className="tabular text-[15px] font-semibold text-[var(--type-liability-fg)]">
                {formatMoney(totalCredit)}
              </div>
            </div>
          </div>
        </section>

        <section>
          <div className="mb-2.5 text-[12.5px] font-medium text-ink-secondary">
            Double-entry ledger lines
          </div>
          {loading && transaction.entries.length === 0 ? (
            <div className="skeleton h-[110px] w-full" />
          ) : (
            <div className="overflow-hidden rounded-[12px] border border-border-subtle">
              <table className="w-full border-collapse text-[13px]">
                <thead>
                  <tr className={tableHeadRow}>
                    <th className="px-3.5 py-2.5 text-left">Account</th>
                    <th className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      Debit
                    </th>
                    <th className="whitespace-nowrap px-3.5 py-2.5 text-right">
                      Credit
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-subtle">
                  {transaction.entries.map((entry) => {
                    const acc = accountsById.get(entry.accountId);
                    return (
                      <tr key={entry.id}>
                        <td className="px-3.5 py-2.5 align-top">
                          {onFilterByAccount && acc ? (
                            <button
                              type="button"
                              className="text-left font-semibold text-ink-primary hover:text-accent hover:underline"
                              onClick={() => {
                                onFilterByAccount(acc.id);
                                onClose();
                              }}
                              title={`Filter journal by ${acc.name}`}
                            >
                              {acc.name}
                            </button>
                          ) : (
                            <div className="font-semibold text-ink-primary">
                              {acc ? acc.name : shortenId(entry.accountId)}
                            </div>
                          )}
                          {acc && (
                            <div className="mt-1">
                              <span
                                className={`inline-flex items-center whitespace-nowrap rounded-full border px-2 py-0.5 text-[11px] font-medium ${ACCOUNT_TYPE_BADGE[acc.type]}`}
                              >
                                {ACCOUNT_TYPE_META[acc.type].label}
                              </span>
                            </div>
                          )}
                          {entry.description && (
                            <div className="mt-1 text-[12px] text-ink-muted">
                              {entry.description}
                            </div>
                          )}
                        </td>
                        <td className="tabular whitespace-nowrap px-3.5 py-2.5 text-right align-top font-medium text-ink-primary">
                          {entry.type === "debit"
                            ? formatMoney(entry.amount)
                            : "—"}
                        </td>
                        <td className="tabular whitespace-nowrap px-3.5 py-2.5 text-right align-top font-medium text-ink-primary">
                          {entry.type === "credit"
                            ? formatMoney(entry.amount)
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t border-border-subtle bg-surface-subtle font-semibold text-ink-primary">
                    <td className="px-3.5 py-2.5">Totals</td>
                    <td className="tabular whitespace-nowrap px-3.5 py-2.5 text-right">
                      {formatMoney(totalDebit)}
                    </td>
                    <td className="tabular whitespace-nowrap px-3.5 py-2.5 text-right">
                      {formatMoney(totalCredit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </section>

        <section className="flex flex-col divide-y divide-border-subtle rounded-[12px] border border-border-subtle bg-surface">
          <div className="flex flex-col gap-1.5 px-4 py-3">
            <span className="text-[12px] font-medium text-ink-muted">
              Transaction ID
            </span>
            <div>
              <button
                type="button"
                className="mono inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                onClick={() => onCopy(transaction.id, "Transaction ID")}
              >
                <span className="truncate">{transaction.id}</span>
                <CopyIcon size={12} className="shrink-0" />
              </button>
            </div>
          </div>

          {transaction.reference && (
            <div className="flex flex-col gap-1 px-4 py-3">
              <span className="text-[12px] font-medium text-ink-muted">
                Reference
              </span>
              <span className="mono break-words text-[13px] text-ink-primary">
                {transaction.reference}
              </span>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 px-4 py-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] font-medium text-ink-muted">
                Created
              </span>
              <span className="tabular text-[13px] text-ink-primary">
                {formatDateTime(transaction.createdAt)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] font-medium text-ink-muted">
                Last updated
              </span>
              <span className="tabular text-[13px] text-ink-primary">
                {formatDateTime(transaction.updatedAt)}
              </span>
            </div>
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
    </DialogShell>
  );
}
