"use client";

import { useState } from "react";
import type { Account } from "../lib/types";
import { btnDanger, btnIcon, btnSecondary } from "../lib/ui";
import { CloseIcon } from "./icons";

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
      className="fixed inset-0 z-60 flex animate-fade-in items-center justify-center bg-slate-900/48 p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-account-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[430px] animate-slide-up overflow-y-auto rounded-[18px] border border-border-subtle bg-surface shadow-[var(--shadow-lg)]">
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
          <div>
            <h2
              id="delete-account-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
            >
              Delete Account
            </h2>
            <p className="mt-[3px] text-[13px] text-ink-muted">
              This account will be soft-deleted from your active chart of
              accounts.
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

        <div className="flex flex-col gap-4 px-[22px] py-5">
          <p className="text-[13.5px] leading-[1.55] text-ink-secondary">
            Are you sure you want to delete{" "}
            <strong className="text-ink-primary">{account.name}</strong>?
            Historical transaction entries remain preserved for audit integrity.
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
              <span>Delete Account</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
