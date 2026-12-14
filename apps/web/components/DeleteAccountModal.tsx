"use client";

import { useState } from "react";
import type { Account } from "../lib/types";
import { CloseIcon } from "./icons";
import styles from "../app/accounts/accounts.module.css";

interface DeleteAccountModalProps {
  account: Account | null;
  onClose: () => void;
  onConfirm: (account: Account) => Promise<void>;
}

export function DeleteAccountModal({
  account,
  onClose,
  onConfirm,
}: DeleteAccountModalProps) {
  const [deleting, setDeleting] = useState(false);

  if (!account) return null;

  async function handleConfirm() {
    if (!account) return;
    setDeleting(true);
    try {
      await onConfirm(account);
      onClose();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className={`${styles.modal} ${styles.modalSmall}`}>
        <div className={styles.modalHeader}>
          <div>
            <h2 id="delete-account-title" className={styles.modalTitle}>
              Delete Account
            </h2>
            <p className={styles.modalSubtitle}>
              This account will be soft-deleted from your active chart of
              accounts.
            </p>
          </div>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            disabled={deleting}
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <div className={styles.modalBody}>
          <p style={{ fontSize: "13.5px", lineHeight: 1.55, color: "var(--text-secondary)" }}>
            Are you sure you want to delete{" "}
            <strong style={{ color: "var(--text-primary)" }}>
              {account.name}
            </strong>
            ? Historical transaction entries remain preserved for audit
            integrity.
          </p>
        </div>

        <div className={styles.modalFooter}>
          <button
            type="button"
            className={styles.secondaryBtn}
            onClick={onClose}
            disabled={deleting}
          >
            Cancel
          </button>
          <button
            type="button"
            className={styles.dangerBtn}
            onClick={handleConfirm}
            disabled={deleting}
          >
            {deleting ? (
              <>
                <span className="spinner" />
                <span>Deleting…</span>
              </>
            ) : (
              <span>Delete Account</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
