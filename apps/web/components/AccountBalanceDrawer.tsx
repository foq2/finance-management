"use client";

import { useEffect } from "react";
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
import {
  CloseIcon,
  CopyIcon,
  EditIcon,
  RefreshIcon,
  TrashIcon,
} from "./icons";

interface AccountBalanceDrawerProps {
  account: Account | null;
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
  balance,
  loadingBalance,
  onClose,
  onRefreshBalance,
  onEdit,
  onDelete,
  onCopy,
}: AccountBalanceDrawerProps) {
  useEffect(() => {
    if (!account) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [account, onClose]);

  if (!account) return null;

  const meta = ACCOUNT_TYPE_META[account.type];
  const debitNum = Number(balance?.totalDebit ?? 0);
  const creditNum = Number(balance?.totalCredit ?? 0);
  const totalVolume = debitNum + creditNum;
  const debitPct = totalVolume > 0 ? (debitNum / totalVolume) * 100 : 50;
  const creditPct = totalVolume > 0 ? (creditNum / totalVolume) * 100 : 50;

  return (
    <div
      className="fixed inset-0 z-55 flex animate-fade-in justify-end bg-slate-900/42 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-account-name"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className="flex h-full w-full max-w-[440px] animate-slide-in-right flex-col border-l border-border-subtle bg-surface shadow-[var(--shadow-lg)]">
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
          <div>
            <div className="flex items-center gap-2">
              <h2
                id="drawer-account-name"
                className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
              >
                {account.name}
              </h2>
              <span
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full border px-[9px] py-[3px] text-xs font-medium ${ACCOUNT_TYPE_BADGE[account.type]}`}
              >
                <span className="h-1.5 w-1.5 rounded-full bg-current" />
                {meta.label}
              </span>
            </div>
            <p className="mt-[3px] text-[13px] text-ink-muted">
              Double-entry balance &amp; ledger details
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
                Current Balance
              </span>
              <span className="rounded-full border border-teal-300/24 bg-teal-500/16 px-2 py-0.5 text-[11px] font-medium text-teal-200">
                Normal {meta.normalBalance}
              </span>
            </div>

            {loadingBalance && !balance ? (
              <div className="skeleton mb-4 h-9 w-[62%] opacity-20" />
            ) : (
              <div className="mono mb-4 text-[30px] font-semibold tracking-[-0.03em]">
                {formatMoney(balance?.balance ?? "0")}
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 border-t border-slate-400/18 pt-3.5">
              <div>
                <div className="mb-1 text-[11px] text-slate-400">
                  Total Debit
                </div>
                <div className="mono text-[15px] font-semibold text-slate-50">
                  {formatMoney(balance?.totalDebit ?? "0")}
                </div>
              </div>
              <div>
                <div className="mb-1 text-[11px] text-slate-400">
                  Total Credit
                </div>
                <div className="mono text-[15px] font-semibold text-slate-50">
                  {formatMoney(balance?.totalCredit ?? "0")}
                </div>
              </div>
            </div>

            <div
              className="mt-3.5 flex h-1.5 overflow-hidden rounded-full bg-slate-400/20"
              title={`Debit ${debitPct.toFixed(0)}% / Credit ${creditPct.toFixed(0)}%`}
            >
              <div
                className="bg-emerald-400"
                style={{ width: `${debitPct}%` }}
              />
              <div
                className="bg-rose-400"
                style={{ width: `${creditPct}%` }}
              />
            </div>
          </section>

          <section className="flex flex-col gap-3">
            <div className="flex flex-col gap-1 border-b border-border-subtle pb-3">
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                Description
              </span>
              <span className="break-words text-[13.5px] text-ink-primary">
                {account.description || "No description provided."}
              </span>
            </div>

            <div className="flex flex-col gap-1 border-b border-border-subtle pb-3">
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                Account ID
              </span>
              <div>
                <button
                  type="button"
                  className="mono inline-flex items-center gap-[5px] rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-[3px] text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                  onClick={() => onCopy(account.id, "Account ID")}
                >
                  <span>{account.id}</span>
                  <CopyIcon size={12} />
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1 border-b border-border-subtle pb-3">
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                Category ID
              </span>
              <div>
                <button
                  type="button"
                  className="mono inline-flex items-center gap-[5px] rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-[3px] text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                  onClick={() => onCopy(account.categoryId, "Category ID")}
                >
                  <span>{account.categoryId || "—"}</span>
                  {account.categoryId && <CopyIcon size={12} />}
                </button>
              </div>
            </div>

            <div className="flex flex-col gap-1 border-b border-border-subtle pb-3">
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                Created
              </span>
              <span className="tabular break-words text-[13.5px] text-ink-primary">
                {formatDateTime(account.createdAt)}
              </span>
            </div>

            <div className="flex flex-col gap-1">
              <span className="text-[11.5px] font-medium uppercase tracking-[0.04em] text-ink-muted">
                Last Updated
              </span>
              <span className="tabular break-words text-[13.5px] text-ink-primary">
                {formatDateTime(account.updatedAt)}
              </span>
            </div>
          </section>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle bg-surface-subtle px-[22px] py-3.5">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => onRefreshBalance(account.id)}
            disabled={loadingBalance}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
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
      </aside>
    </div>
  );
}
