"use client";

import { useState } from "react";
import type { Transaction } from "../lib/types";
import { btnDanger, btnIcon, btnSecondary } from "../lib/ui";
import { DialogShell } from "./DialogShell";
import { CloseIcon } from "./icons";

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
    <DialogShell
      open={Boolean(transaction)}
      onClose={onClose}
      canClose={!deleting}
      labelledBy="delete-tx-title"
      maxWidthClass="max-w-[430px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
        <div>
          <h2
            id="delete-tx-title"
            className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
          >
            Delete transaction
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            Removes this journal entry and its debit and credit lines.
          </p>
        </div>
        <button
          type="button"
          className={btnIcon}
          onClick={onClose}
          disabled={deleting}
          aria-label="Close modal"
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="px-[22px] py-5">
        <p className="text-[13.5px] leading-relaxed text-ink-secondary">
          Are you sure you want to delete{" "}
          <strong className="font-semibold text-ink-primary">
            {transaction.description}
          </strong>
          ? Associated account balances will recalculate without its entries.
        </p>
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle bg-surface-subtle px-[22px] py-3.5">
        <button
          type="button"
          className={btnSecondary}
          onClick={onClose}
          disabled={deleting}
        >
          Cancel
        </button>
        <button
          type="button"
          className={btnDanger}
          onClick={handleConfirm}
          disabled={deleting}
        >
          {deleting ? (
            <>
              <span className="spinner" />
              <span>Deleting…</span>
            </>
          ) : (
            <span>Delete transaction</span>
          )}
        </button>
      </div>
    </DialogShell>
  );
}
