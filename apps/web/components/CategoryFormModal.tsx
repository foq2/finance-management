"use client";

import { useMemo, useState, type FormEvent } from "react";
import type {
  Category,
  CreateCategoryBody,
  UpdateCategoryBody,
} from "../lib/types";
import { ApiClientError } from "../lib/api";
import { btnIcon, btnPrimary, btnSecondary, formInput } from "../lib/ui";
import { DialogShell } from "./DialogShell";
import { AlertCircleIcon, CloseIcon } from "./icons";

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

function CategoryFormContent({
  category,
  defaultParentId = null,
  allCategories,
  onClose,
  onSubmit,
}: Omit<CategoryFormModalProps, "open">) {
  const isEditing = Boolean(category);
  const [name, setName] = useState(() => category?.name ?? "");
  const [parentId, setParentId] = useState<string>(
    () => category?.parentId ?? defaultParentId ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
    <DialogShell
      open
      onClose={onClose}
      canClose={!submitting}
      labelledBy="category-modal-title"
      maxWidthClass="max-w-[440px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
        <div>
          <h2
            id="category-modal-title"
            className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
          >
            {isEditing ? "Edit category" : "New category"}
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            {isEditing
              ? "Rename this category or move it under another parent group."
              : "Organize related accounts under a root group or subcategory."}
          </p>
        </div>
        <button
          type="button"
          className={btnIcon}
          onClick={onClose}
          disabled={submitting}
          aria-label="Close modal"
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <form onSubmit={handleSubmit} noValidate>
        <div className="flex flex-col gap-4 px-[22px] py-5">
          {error && (
            <div
              className="flex items-start gap-2.5 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] text-danger"
              role="alert"
            >
              <AlertCircleIcon size={16} className="mt-0.5 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex flex-col gap-1.5">
            <label
              className="text-[13px] font-medium text-ink-primary"
              htmlFor="category-name"
            >
              Category name
              <span className="ml-0.5 text-danger">*</span>
            </label>
            <input
              id="category-name"
              type="text"
              autoFocus
              className={formInput}
              placeholder="e.g., Cash & Banking, Investments, Utilities"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              className="text-[13px] font-medium text-ink-primary"
              htmlFor="category-parent"
            >
              Parent category
            </label>
            <select
              id="category-parent"
              className={formInput}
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
            <p className="text-[12px] leading-relaxed text-ink-muted">
              Leave empty to create a root group, or nest under an existing
              parent for hierarchical grouping.
            </p>
          </div>
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle bg-surface-subtle px-[22px] py-3.5">
          <button
            type="button"
            className={btnSecondary}
            onClick={onClose}
            disabled={submitting}
          >
            Cancel
          </button>
          <button type="submit" className={btnPrimary} disabled={submitting}>
            {submitting ? (
              <>
                <span className="spinner" />
                <span>{isEditing ? "Saving…" : "Creating…"}</span>
              </>
            ) : (
              <span>{isEditing ? "Save changes" : "Create category"}</span>
            )}
          </button>
        </div>
      </form>
    </DialogShell>
  );
}

export function CategoryFormModal({ open, ...props }: CategoryFormModalProps) {
  if (!open) return null;
  return (
    <CategoryFormContent
      key={`${props.category?.id ?? "new-category"}-${props.defaultParentId ?? ""}`}
      {...props}
    />
  );
}
