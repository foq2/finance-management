"use client";

import { useEffect } from "react";
import {
  ACCOUNT_TYPE_META,
  type Account,
  type AccountBalance,
} from "../lib/types";
import { formatDateTime, formatMoney } from "../lib/format";
import {
  CloseIcon,
  CopyIcon,
  EditIcon,
  RefreshIcon,
  TrashIcon,
} from "./icons";
import styles from "../app/accounts/accounts.module.css";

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
      className={styles.drawerOverlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="drawer-account-name"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className={styles.drawer}>
        <div className={styles.modalHeader}>
          <div>
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <h2 id="drawer-account-name" className={styles.modalTitle}>
                {account.name}
              </h2>
              <span
                className={`${styles.typeBadge} ${styles[`type_${account.type}`]}`}
              >
                <span className={styles.typeDot} />
                {meta.label}
              </span>
            </div>
            <p className={styles.modalSubtitle}>
              Double-entry balance &amp; ledger details
            </p>
          </div>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            aria-label="Close drawer"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className={styles.drawerBody}>
          <section className={styles.balanceHighlight}>
            <div className={styles.balanceTopRow}>
              <span className={styles.balanceLabel}>Current Balance</span>
              <span className={styles.normalSidePill}>
                Normal {meta.normalBalance}
              </span>
            </div>

            {loadingBalance && !balance ? (
              <div
                className="skeleton"
                style={{ height: 36, width: "62%", marginBottom: 16, opacity: 0.2 }}
              />
            ) : (
              <div className={`${styles.balanceHero} mono`}>
                {formatMoney(balance?.balance ?? "0")}
              </div>
            )}

            <div className={styles.dcGrid}>
              <div>
                <div className={styles.dcLabel}>Total Debit</div>
                <div className={`${styles.dcVal} mono`}>
                  {formatMoney(balance?.totalDebit ?? "0")}
                </div>
              </div>
              <div>
                <div className={styles.dcLabel}>Total Credit</div>
                <div className={`${styles.dcVal} mono`}>
                  {formatMoney(balance?.totalCredit ?? "0")}
                </div>
              </div>
            </div>

            <div
              className={styles.ratioBar}
              title={`Debit ${debitPct.toFixed(0)}% / Credit ${creditPct.toFixed(0)}%`}
            >
              <div
                className={styles.ratioDebit}
                style={{ width: `${debitPct}%` }}
              />
              <div
                className={styles.ratioCredit}
                style={{ width: `${creditPct}%` }}
              />
            </div>
          </section>

          <section className={styles.detailList}>
            <div className={styles.detailRow}>
              <span className={styles.detailKey}>Description</span>
              <span className={styles.detailVal}>
                {account.description || "No description provided."}
              </span>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailKey}>Account ID</span>
              <div>
                <button
                  type="button"
                  className={`${styles.idPill} mono`}
                  onClick={() => onCopy(account.id, "Account ID")}
                >
                  <span>{account.id}</span>
                  <CopyIcon size={12} />
                </button>
              </div>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailKey}>Category ID</span>
              <div>
                <button
                  type="button"
                  className={`${styles.idPill} mono`}
                  onClick={() => onCopy(account.categoryId, "Category ID")}
                >
                  <span>{account.categoryId || "—"}</span>
                  {account.categoryId && <CopyIcon size={12} />}
                </button>
              </div>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailKey}>Created</span>
              <span className={`${styles.detailVal} tabular`}>
                {formatDateTime(account.createdAt)}
              </span>
            </div>

            <div className={styles.detailRow}>
              <span className={styles.detailKey}>Last Updated</span>
              <span className={`${styles.detailVal} tabular`}>
                {formatDateTime(account.updatedAt)}
              </span>
            </div>
          </section>
        </div>

        <div className={styles.modalFooter}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={() => onRefreshBalance(account.id)}
            disabled={loadingBalance}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={styles.secondaryBtn}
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
            className={styles.dangerBtn}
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
