"use client";

import { useState } from "react";
import type { Transaction } from "../lib/types";
import { CloseIcon } from "./icons";
import sharedStyles from "../app/accounts/accounts.module.css";

interface DeleteTransactionModalProps {
  transaction: Transaction | null;
  onClose: () => void;
  onConfirm: (tx: Transaction) => Promise<void>;
}

export function DeleteTransactionModal({
  transaction,
  onClose,
  onConfirm,
}: DeleteTransactionModalProps) {
  const [deleting, setDeleting] = useState(false);

  if (!transaction) return null;

  async function handleConfirm() {
    if (!transaction) return;
    setDeleting(true);
    try {
      await onConfirm(transaction);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className={sharedStyles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-tx-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className={`${sharedStyles.modal} ${sharedStyles.modalSmall}`}>
        <div className={sharedStyles.modalHeader}>
          <div>
            <h2 id="delete-tx-title" className={sharedStyles.modalTitle}>
              Delete Transaction
            </h2>
            <p className={sharedStyles.modalSubtitle}>
              Removes this journal entry and its debit/credit legs from active
              balances.
            </p>
          </div>
          <button
            type="button"
            className={sharedStyles.iconBtn}
            onClick={onClose}
            disabled={deleting}
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className={sharedStyles.modalBody}>
          <p
            style={{
              fontSize: "13.5px",
              lineHeight: 1.55,
              color: "var(--text-secondary)",
            }}
          >
            Are you sure you want to delete{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {transaction.description}
            </strong>
            ? Associated account balances will recalculate without its entries.
          </p>
        </div>

        <div className={sharedStyles.modalFooter}>
          <button
            type="button"
            className={sharedStyles.secondaryBtn}
            onClick={onClose}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className={sharedStyles.dangerBtn}
            onClick={handleConfirm}
            disabled={deleting}
          >
            {deleting ? (
              <>
                <span className="spinner" />
                <span>Deleting…</span>
              </>
            ) : (
              <span>Delete Transaction</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
