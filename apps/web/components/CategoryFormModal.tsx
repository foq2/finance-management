"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import type {
  Category,
  CreateCategoryBody,
  UpdateCategoryBody,
} from "../lib/types";
import { ApiClientError } from "../lib/api";
import { AlertCircleIcon, CloseIcon } from "./icons";
import sharedStyles from "../app/accounts/accounts.module.css";
import catStyles from "../app/categories/categories.module.css";

interface CategoryFormModalProps {
  open: boolean;
  category: Category | null;
  defaultParentId?: string | null;
  allCategories: Category[];
  onClose: () => void;
  onSubmit: (
    payload: CreateCategoryBody | UpdateCategoryBody,
    editingId?: string,
  ) => Promise<void>;
}

function collectDescendantIds(
  rootId: string,
  categories: Category[],
): Set<string> {
  const blocked = new Set<string>([rootId]);
  let changed = true;
  while (changed) {
    changed = false;
    for (const cat of categories) {
      if (cat.parentId && blocked.has(cat.parentId) && !blocked.has(cat.id)) {
        blocked.add(cat.id);
        changed = true;
      }
    }
  }
  return blocked;
}

export function CategoryFormModal({
  open,
  category,
  defaultParentId = null,
  allCategories,
  onClose,
  onSubmit,
}: CategoryFormModalProps) {
  const isEditing = Boolean(category);
  const [name, setName] = useState("");
  const [parentId, setParentId] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (category) {
      setName(category.name);
      setParentId(category.parentId ?? "");
    } else {
      setName("");
      setParentId(defaultParentId ?? "");
    }
  }, [open, category, defaultParentId]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, submitting, onClose]);

  const parentOptions = useMemo(() => {
    const blocked = category
      ? collectDescendantIds(category.id, allCategories)
      : new Set<string>();
    const byId = new Map(allCategories.map((c) => [c.id, c]));

    function getPathLabel(cat: Category): string {
      const parts: string[] = [cat.name];
      let cursor = cat.parentId ? byId.get(cat.parentId) : undefined;
      let guard = 0;
      while (cursor && guard < 6) {
        parts.unshift(cursor.name);
        cursor = cursor.parentId ? byId.get(cursor.parentId) : undefined;
        guard += 1;
      }
      return parts.join(" / ");
    }

    return allCategories
      .filter((c) => !blocked.has(c.id))
      .map((c) => ({ id: c.id, label: getPathLabel(c) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [allCategories, category]);

  if (!open) return null;

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    if (!trimmedName) {
      setError("Category name is required.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: CreateCategoryBody = {
        name: trimmedName,
        parentId: parentId || null,
      };
      await onSubmit(payload, category?.id);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Unable to save category. Please try again.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div
      className={sharedStyles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="category-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className={`${sharedStyles.modal} ${sharedStyles.modalSmall}`}>
        <div className={sharedStyles.modalHeader}>
          <div>
            <h2 id="category-modal-title" className={sharedStyles.modalTitle}>
              {isEditing ? "Edit Category" : "Create Category"}
            </h2>
            <p className={sharedStyles.modalSubtitle}>
              {isEditing
                ? "Rename this category or move it under another parent group."
                : "Organize related accounts under a root group or subcategory."}
            </p>
          </div>
          <button
            type="button"
            className={sharedStyles.iconBtn}
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className={sharedStyles.modalBody}>
            {error && (
              <div
                className={sharedStyles.errorBox}
                style={{ margin: 0 }}
                role="alert"
              >
                <div className={sharedStyles.errorBoxLeft}>
                  <AlertCircleIcon size={16} />
                  <span>{error}</span>
                </div>
              </div>
            )}

            <div className={sharedStyles.formField}>
              <label
                className={sharedStyles.formLabel}
                htmlFor="category-name"
              >
                Category Name
                <span className={sharedStyles.requiredMark}>*</span>
              </label>
              <input
                id="category-name"
                type="text"
                autoFocus
                className={sharedStyles.formInput}
                placeholder="e.g., Cash & Banking, Investments, Utilities"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className={sharedStyles.formField}>
              <label
                className={sharedStyles.formLabel}
                htmlFor="category-parent"
              >
                Parent Category
              </label>
              <select
                id="category-parent"
                className={catStyles.selectInput}
                value={parentId}
                onChange={(e) => setParentId(e.target.value)}
                disabled={submitting}
              >
                <option value="">None (Top-level root group)</option>
                {parentOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
              <p className={sharedStyles.fieldHint}>
                Leave empty to create a root category, or nest under an existing
                parent for hierarchical grouping.
              </p>
            </div>
          </div>

          <div className={sharedStyles.modalFooter}>
            <button
              type="button"
              className={sharedStyles.secondaryBtn}
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={sharedStyles.primaryBtn}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinner" />
                  <span>{isEditing ? "Saving…" : "Creating…"}</span>
                </>
              ) : (
                <span>{isEditing ? "Save Changes" : "Create Category"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
