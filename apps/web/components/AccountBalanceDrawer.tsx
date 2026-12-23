"use client";

import Link from "next/link";
import {
  ACCOUNT_TYPE_META,
  type Account,
  type AccountBalance,
} from "../lib/types";
import { formatDateTime, formatMoney } from "../lib/format";
import {
  ACCOUNT_TYPE_BADGE,
  btnDanger,
  btnIcon,
  btnSecondary,
} from "../lib/ui";
import { DialogShell } from "./DialogShell";
import {
  ArrowUpRightIcon,
  CloseIcon,
  CopyIcon,
  EditIcon,
  RefreshIcon,
  TrashIcon,
} from "./icons";

interface AccountBalanceDrawerProps {
  account: Account | null;
  categoryLabel?: string | null;
  balance: AccountBalance | undefined;
  loadingBalance: boolean;
  onClose: () => void;
  onRefreshBalance: (accountId: string) => void;
  onEdit: (account: Account) => void;
  onDelete: (account: Account) => void;
  onCopy: (text: string, label: string) => void;
}

export function AccountBalanceDrawer({
  account,
  categoryLabel,
  balance,
  loadingBalance,
  onClose,
  onRefreshBalance,
  onEdit,
  onDelete,
  onCopy,
}: AccountBalanceDrawerProps) {
  if (!account) return null;

  const meta = ACCOUNT_TYPE_META[account.type];
  const debitNum = Number(balance?.totalDebit ?? 0);
  const creditNum = Number(balance?.totalCredit ?? 0);
  const totalVolume = debitNum + creditNum;
  const debitPct = totalVolume > 0 ? (debitNum / totalVolume) * 100 : 50;
  const creditPct = totalVolume > 0 ? (creditNum / totalVolume) * 100 : 50;

  return (
    <DialogShell
      open={Boolean(account)}
      onClose={onClose}
      labelledBy="drawer-account-name"
      variant="drawer"
      maxWidthClass="max-w-[450px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h2
              id="drawer-account-name"
              className="truncate text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
            >
              {account.name}
            </h2>
            <span
              className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-2.5 py-0.5 text-[12px] font-medium ${ACCOUNT_TYPE_BADGE[account.type]}`}
            >
              <span className="h-1.5 w-1.5 rounded-full bg-current" />
              {meta.label}
            </span>
          </div>
          <p className="mt-1 text-[13px] text-ink-muted">
            Normal {meta.normalBalance} balance · Ledger inspector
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
              Current balance
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[12px] font-medium text-ink-secondary transition-colors hover:bg-surface-hover hover:text-ink-primary disabled:opacity-50"
              onClick={() => onRefreshBalance(account.id)}
              disabled={loadingBalance}
            >
              <RefreshIcon size={13} />
              <span>{loadingBalance ? "Updating…" : "Refresh"}</span>
            </button>
          </div>

          {loadingBalance && !balance ? (
            <div className="skeleton mb-4 h-9 w-[60%]" />
          ) : (
            <div className="tabular mb-4 text-[30px] font-semibold tracking-[-0.03em] text-ink-primary">
              {formatMoney(balance?.balance ?? "0")}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3 border-t border-border-subtle pt-3.5">
            <div>
              <div className="mb-0.5 text-[12px] text-ink-muted">
                Total debit
              </div>
              <div className="tabular text-[15px] font-semibold text-[var(--type-asset-fg)]">
                {formatMoney(balance?.totalDebit ?? "0")}
              </div>
            </div>
            <div>
              <div className="mb-0.5 text-[12px] text-ink-muted">
                Total credit
              </div>
              <div className="tabular text-[15px] font-semibold text-[var(--type-liability-fg)]">
                {formatMoney(balance?.totalCredit ?? "0")}
              </div>
            </div>
          </div>

          <div className="mt-3.5">
            <div
              className="flex h-2 overflow-hidden rounded-full bg-border-subtle"
              title={`Debit ${debitPct.toFixed(0)}% / Credit ${creditPct.toFixed(0)}%`}
            >
              <div
                className="bg-[var(--type-asset-fg)]"
                style={{ width: `${debitPct}%` }}
              />
              <div
                className="bg-[var(--type-liability-fg)]"
                style={{ width: `${creditPct}%` }}
              />
            </div>
            <div className="mt-1.5 flex items-center justify-between text-[11.5px] text-ink-muted tabular">
              <span>
                Debit {totalVolume > 0 ? `${debitPct.toFixed(0)}%` : "0%"}
              </span>
              <span>
                Credit {totalVolume > 0 ? `${creditPct.toFixed(0)}%` : "0%"}
              </span>
            </div>
          </div>
        </section>

        <Link
          href={`/transactions?accountId=${encodeURIComponent(account.id)}`}
          className="flex items-center justify-between gap-3 rounded-[12px] border border-border-default bg-surface px-4 py-3 text-[13.5px] font-medium text-ink-primary transition-colors hover:border-accent hover:bg-accent-soft hover:text-accent"
          onClick={onClose}
        >
          <span>View journal transactions for this account</span>
          <ArrowUpRightIcon size={16} />
        </Link>

        <section className="flex flex-col divide-y divide-border-subtle rounded-[12px] border border-border-subtle bg-surface">
          <div className="flex flex-col gap-1 px-4 py-3">
            <span className="text-[12px] font-medium text-ink-muted">
              Description
            </span>
            <span className="break-words text-[13.5px] leading-relaxed text-ink-primary">
              {account.description || "No description provided."}
            </span>
          </div>

          <div className="flex flex-col gap-1.5 px-4 py-3">
            <span className="text-[12px] font-medium text-ink-muted">
              Category
            </span>
            {categoryLabel ? (
              <span className="text-[13.5px] font-medium text-ink-primary">
                {categoryLabel}
              </span>
            ) : null}
            {account.categoryId ? (
              <div>
                <button
                  type="button"
                  className="mono inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                  onClick={() => onCopy(account.categoryId, "Category ID")}
                >
                  <span className="truncate">{account.categoryId}</span>
                  <CopyIcon size={12} className="shrink-0" />
                </button>
              </div>
            ) : (
              <span className="text-[13px] text-ink-muted">—</span>
            )}
          </div>

          <div className="flex flex-col gap-1.5 px-4 py-3">
            <span className="text-[12px] font-medium text-ink-muted">
              Account ID
            </span>
            <div>
              <button
                type="button"
                className="mono inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                onClick={() => onCopy(account.id, "Account ID")}
              >
                <span className="truncate">{account.id}</span>
                <CopyIcon size={12} className="shrink-0" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 px-4 py-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] font-medium text-ink-muted">
                Created
              </span>
              <span className="tabular text-[13px] text-ink-primary">
                {formatDateTime(account.createdAt)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] font-medium text-ink-muted">
                Last updated
              </span>
              <span className="tabular text-[13px] text-ink-primary">
                {formatDateTime(account.updatedAt)}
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
            onEdit(account);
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
            onDelete(account);
          }}
        >
          <TrashIcon size={15} />
          <span>Delete</span>
        </button>
      </div>
    </DialogShell>
  );
}
