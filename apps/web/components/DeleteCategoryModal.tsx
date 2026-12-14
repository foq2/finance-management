"use client";

import { useState } from "react";
import type { Category } from "../lib/types";
import { CloseIcon } from "./icons";
import sharedStyles from "../app/accounts/accounts.module.css";
import catStyles from "../app/categories/categories.module.css";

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
      className={sharedStyles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="delete-category-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !deleting) onClose();
      }}
    >
      <div className={`${sharedStyles.modal} ${sharedStyles.modalSmall}`}>
        <div className={sharedStyles.modalHeader}>
          <div>
            <h2 id="delete-category-title" className={sharedStyles.modalTitle}>
              Delete Category
            </h2>
            <p className={sharedStyles.modalSubtitle}>
              This category will be removed from your active hierarchy.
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
              {category.name}
            </strong>
            ?
          </p>

          {(childCount > 0 || linkedAccountCount > 0) && (
            <div className={catStyles.warningNote}>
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
              <span>Delete Category</span>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
