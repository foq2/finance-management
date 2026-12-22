"use client";

import { useState } from "react";
import type { Category } from "../lib/types";
import { btnDanger, btnIcon, btnSecondary } from "../lib/ui";
import { CloseIcon } from "./icons";

interface DeleteCategoryModalProps {
  category: Category | null;
  childCount: number;
  linkedAccountCount: number;
  onClose: () => void;
  onConfirm: (category: Category) => Promise<void>;
}

export function DeleteCategoryModal({
  category,
  childCount,
  linkedAccountCount,
  onClose,
  onConfirm,
}: DeleteCategoryModalProps) {
  const [deleting, setDeleting] = useState(false);

  if (!category) return null;

  async function handleConfirm() {
    if (!category) return;
    setDeleting(true);
    try {
      await onConfirm(category);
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
      aria-labelledby="delete-category-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[430px] animate-slide-up overflow-y-auto rounded-[18px] border border-border-subtle bg-surface shadow-[var(--shadow-lg)]">
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
          <div>
            <h2
              id="delete-category-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
            >
              Delete Category
            </h2>
            <p className="mt-[3px] text-[13px] text-ink-muted">
              This category will be removed from your active hierarchy.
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
            <strong className="text-ink-primary">{category.name}</strong>?
          </p>

          {(childCount > 0 || linkedAccountCount > 0) && (
            <div className="rounded-[10px] border border-warning-border bg-warning-soft px-3 py-2.5 text-[12.5px] leading-normal text-[#92400e]">
              {childCount > 0 && (
                <div>
                  • {childCount} subcategor{childCount === 1 ? "y" : "ies"} will
                  become top-level root groups.
                </div>
              )}
              {linkedAccountCount > 0 && (
                <div>
                  • {linkedAccountCount} linked account
                  {linkedAccountCount === 1 ? "" : "s"} currently reference this
                  category.
                </div>
              )}
            </div>
          )}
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
              <span>Delete Category</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
