"use client";

import { useEffect } from "react";
import {
  ACCOUNT_TYPE_META,
  type Account,
  type TransactionDetail,
} from "../lib/types";
import { formatDate, formatDateTime, formatMoney, shortenId } from "../lib/format";
import {
  CheckIcon,
  CloseIcon,
  CopyIcon,
  EditIcon,
  TrashIcon,
} from "./icons";
import sharedStyles from "../app/accounts/accounts.module.css";
import txStyles from "../app/transactions/transactions.module.css";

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
      className={sharedStyles.drawerOverlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="tx-drawer-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <aside className={`${sharedStyles.drawer} ${txStyles.drawerWide}`}>
        <div className={sharedStyles.modalHeader}>
          <div>
            <h2 id="tx-drawer-title" className={sharedStyles.modalTitle}>
              {transaction.description}
            </h2>
            <p className={sharedStyles.modalSubtitle}>
              Posted on {formatDate(transaction.date)}
              {transaction.reference ? ` · Ref ${transaction.reference}` : ""}
            </p>
          </div>
          <button
            type="button"
            className={sharedStyles.iconBtn}
            onClick={onClose}
            aria-label="Close drawer"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className={sharedStyles.drawerBody}>
          <section className={sharedStyles.balanceHighlight}>
            <div className={sharedStyles.balanceTopRow}>
              <span className={sharedStyles.balanceLabel}>Journal Total</span>
              <span className={sharedStyles.normalSidePill}>
                <CheckIcon size={11} style={{ marginRight: 4, verticalAlign: "-1px" }} />
                Balanced ({transaction.entries.length} lines)
              </span>
            </div>
            <div className={`${sharedStyles.balanceHero} mono`}>
              {formatMoney(totalDebit)}
            </div>
            <div className={sharedStyles.dcGrid}>
              <div>
                <div className={sharedStyles.dcLabel}>Total Debits</div>
                <div className={`${sharedStyles.dcVal} mono`}>
                  {formatMoney(totalDebit)}
                </div>
              </div>
              <div>
                <div className={sharedStyles.dcLabel}>Total Credits</div>
                <div className={`${sharedStyles.dcVal} mono`}>
                  {formatMoney(totalCredit)}
                </div>
              </div>
            </div>
          </section>

          <section>
            <div
              className={sharedStyles.detailKey}
              style={{ marginBottom: 10 }}
            >
              Double-Entry Ledger Lines
            </div>
            {loading ? (
              <div className="skeleton" style={{ height: 110, width: "100%" }} />
            ) : (
              <table className={txStyles.journalTable}>
                <thead>
                  <tr>
                    <th>Account</th>
                    <th className={txStyles.journalNumCol}>Debit</th>
                    <th className={txStyles.journalNumCol}>Credit</th>
                  </tr>
                </thead>
                <tbody>
                  {transaction.entries.map((entry) => {
                    const acc = accountsById.get(entry.accountId);
                    return (
                      <tr key={entry.id}>
                        <td>
                          <div style={{ fontWeight: 600 }}>
                            {acc ? acc.name : shortenId(entry.accountId)}
                          </div>
                          {acc && (
                            <span
                              className={`${sharedStyles.typeBadge} ${
                                sharedStyles[`type_${acc.type}`]
                              }`}
                              style={{
                                marginTop: 4,
                                fontSize: 10.5,
                                padding: "1px 7px",
                              }}
                            >
                              {ACCOUNT_TYPE_META[acc.type].label}
                            </span>
                          )}
                          {entry.description && (
                            <div className={txStyles.journalNote}>
                              {entry.description}
                            </div>
                          )}
                        </td>
                        <td className={`${txStyles.journalNumCol} mono`}>
                          {entry.type === "debit"
                            ? formatMoney(entry.amount)
                            : "—"}
                        </td>
                        <td className={`${txStyles.journalNumCol} mono`}>
                          {entry.type === "credit"
                            ? formatMoney(entry.amount)
                            : "—"}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr>
                    <td>Totals</td>
                    <td className={`${txStyles.journalNumCol} mono`}>
                      {formatMoney(totalDebit)}
                    </td>
                    <td className={`${txStyles.journalNumCol} mono`}>
                      {formatMoney(totalCredit)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </section>

          <section className={sharedStyles.detailList}>
            <div className={sharedStyles.detailRow}>
              <span className={sharedStyles.detailKey}>Transaction ID</span>
              <div>
                <button
                  type="button"
                  className={`${sharedStyles.idPill} mono`}
                  onClick={() => onCopy(transaction.id, "Transaction ID")}
                >
                  <span>{transaction.id}</span>
                  <CopyIcon size={12} />
                </button>
              </div>
            </div>

            {transaction.reference && (
              <div className={sharedStyles.detailRow}>
                <span className={sharedStyles.detailKey}>Reference</span>
                <span className={`${sharedStyles.detailVal} mono`}>
                  {transaction.reference}
                </span>
              </div>
            )}

            <div className={sharedStyles.detailRow}>
              <span className={sharedStyles.detailKey}>Created</span>
              <span className={`${sharedStyles.detailVal} tabular`}>
                {formatDateTime(transaction.createdAt)}
              </span>
            </div>

            <div className={sharedStyles.detailRow}>
              <span className={sharedStyles.detailKey}>Last Updated</span>
              <span className={`${sharedStyles.detailVal} tabular`}>
                {formatDateTime(transaction.updatedAt)}
              </span>
            </div>
          </section>
        </div>

        <div className={sharedStyles.modalFooter}>
          <button
            type="button"
            className={sharedStyles.secondaryBtn}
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
            className={sharedStyles.dangerBtn}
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
