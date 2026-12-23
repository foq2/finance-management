"use client";

import { useMemo, useState, type FormEvent } from "react";
import {
  ACCOUNT_TYPE_META,
  ACCOUNT_TYPES,
  type Account,
  type AccountType,
  type Category,
  type CreateAccountBody,
  type UpdateAccountBody,
} from "../lib/types";
import { ApiClientError } from "../lib/api";
import { shortenId } from "../lib/format";
import {
  btnIcon,
  btnPrimary,
  btnSecondary,
  formInput,
  formTextarea,
} from "../lib/ui";
import { DialogShell } from "./DialogShell";
import { AlertCircleIcon, CloseIcon } from "./icons";

interface AccountFormModalProps {
  open: boolean;
  account: Account | null;
  categories?: Category[];
  suggestedCategoryIds: string[];
  onClose: () => void;
  onSubmit: (
    payload: CreateAccountBody | UpdateAccountBody,
    editingId?: string,
  ) => Promise<void>;
}

function AccountFormContent({
  account,
  categories = [],
  suggestedCategoryIds,
  onClose,
  onSubmit,
}: Omit<AccountFormModalProps, "open">) {
  const isEditing = Boolean(account);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const [name, setName] = useState(() => account?.name ?? "");
  const [type, setType] = useState<AccountType>(() => account?.type ?? "asset");
  const [categoryId, setCategoryId] = useState(
    () => account?.categoryId ?? categories[0]?.id ?? suggestedCategoryIds[0] ?? "",
  );
  const [manualCategory, setManualCategory] = useState(() => {
    if (categories.length === 0) return true;
    if (account?.categoryId) {
      return !categories.some((c) => c.id === account.categoryId);
    }
    return false;
  });
  const [description, setDescription] = useState(
    () => account?.description ?? "",
  );
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const categoryOptions = useMemo(() => {
    function getPathLabel(cat: Category): string {
      const parts: string[] = [cat.name];
      let cursor = cat.parentId ? categoryById.get(cat.parentId) : undefined;
      let guard = 0;
      while (cursor && guard < 6) {
        parts.unshift(cursor.name);
        cursor = cursor.parentId
          ? categoryById.get(cursor.parentId)
          : undefined;
        guard += 1;
      }
      return parts.join(" / ");
    }

    return categories
      .map((cat) => ({ id: cat.id, label: getPathLabel(cat) }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [categories, categoryById]);

  async function handleSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setError(null);

    const trimmedName = name.trim();
    const trimmedCategoryId = categoryId.trim();
    const trimmedDesc = description.trim();

    if (!trimmedName) {
      setError("Account name is required.");
      return;
    }
    if (!trimmedCategoryId) {
      setError("Select or enter a category for this account.");
      return;
    }

    setSubmitting(true);
    try {
      const payload: CreateAccountBody = {
        name: trimmedName,
        type,
        categoryId: trimmedCategoryId,
        ...(trimmedDesc ? { description: trimmedDesc } : {}),
      };
      await onSubmit(payload, account?.id);
      onClose();
    } catch (err) {
      if (err instanceof ApiClientError) {
        setError(err.message);
      } else if (err instanceof Error) {
        setError(err.message);
      } else {
        setError("Failed to save account. Please check your inputs.");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const selectedMeta = ACCOUNT_TYPE_META[type];

  return (
    <DialogShell
      open
      onClose={onClose}
      canClose={!submitting}
      labelledBy="account-modal-title"
      maxWidthClass="max-w-[540px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
        <div>
          <h2
            id="account-modal-title"
            className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
          >
            {isEditing ? "Edit account" : "New account"}
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            {isEditing
              ? "Update this account's name, type, or linked category."
              : "Add an account to your chart of accounts."}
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
              htmlFor="account-name"
            >
              Account name
              <span className="ml-0.5 text-danger">*</span>
            </label>
            <input
              id="account-name"
              type="text"
              autoFocus
              className={formInput}
              placeholder="e.g., Primary Checking, Visa Card, Salary"
              value={name}
              onChange={(e) => setName(e.target.value)}
              disabled={submitting}
            />
          </div>

          <div className="flex flex-col gap-1.5">
            <span className="text-[13px] font-medium text-ink-primary">
              Account type
              <span className="ml-0.5 text-danger">*</span>
            </span>
            <div
              className="grid grid-cols-3 gap-2 sm:grid-cols-5"
              role="radiogroup"
              aria-label="Account type"
            >
              {ACCOUNT_TYPES.map((item) => {
                const meta = ACCOUNT_TYPE_META[item];
                const selected = type === item;
                return (
                  <button
                    key={item}
                    type="button"
                    role="radio"
                    aria-checked={selected}
                    className={`flex flex-col items-center justify-center rounded-[10px] border px-2 py-2.5 text-[12.5px] font-medium transition-colors ${
                      selected
                        ? "border-accent bg-accent-soft text-accent shadow-[0_0_0_2px_var(--accent-primary-ring)]"
                        : "border-border-default bg-surface text-ink-secondary hover:border-border-strong hover:text-ink-primary"
                    }`}
                    onClick={() => setType(item)}
                    disabled={submitting}
                  >
                    <span>{meta.label}</span>
                  </button>
                );
              })}
            </div>
            <p className="text-[12px] leading-relaxed text-ink-muted">
              <strong className="font-medium text-ink-secondary">
                {selectedMeta.label}
              </strong>{" "}
              (normal {selectedMeta.normalBalance} balance) — {selectedMeta.hint}
              .
            </p>
          </div>

          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between gap-2">
              <label
                className="text-[13px] font-medium text-ink-primary"
                htmlFor={
                  manualCategory
                    ? "account-category-id"
                    : "account-category-select"
                }
              >
                Category
                <span className="ml-0.5 text-danger">*</span>
              </label>
              {categories.length > 0 && (
                <button
                  type="button"
                  className="text-[12px] font-medium text-accent hover:underline"
                  onClick={() => setManualCategory((prev) => !prev)}
                  disabled={submitting}
                >
                  {manualCategory ? "Choose from list" : "Enter ID manually"}
                </button>
              )}
            </div>

            {!manualCategory && categories.length > 0 ? (
              <select
                id="account-category-select"
                className={formInput}
                value={categoryById.has(categoryId) ? categoryId : ""}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={submitting}
              >
                <option value="">Select a category…</option>
                {categoryOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            ) : (
              <>
                <input
                  id="account-category-id"
                  type="text"
                  className={`${formInput} mono`}
                  placeholder="UUID of the category this account belongs to"
                  value={categoryId}
                  onChange={(e) => setCategoryId(e.target.value)}
                  disabled={submitting}
                />
                {categories.length === 0 && suggestedCategoryIds.length > 0 && (
                  <div className="mt-1 flex flex-wrap gap-1.5">
                    {suggestedCategoryIds.slice(0, 4).map((cid) => (
                      <button
                        key={cid}
                        type="button"
                        className="mono rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] text-ink-secondary transition-colors hover:border-accent hover:text-accent"
                        onClick={() => setCategoryId(cid)}
                        disabled={submitting}
                        title={`Use category ${cid}`}
                      >
                        {shortenId(cid)}
                      </button>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <div className="flex flex-col gap-1.5">
            <label
              className="text-[13px] font-medium text-ink-primary"
              htmlFor="account-description"
            >
              Description
            </label>
            <textarea
              id="account-description"
              className={formTextarea}
              placeholder="Optional notes about how this account is used…"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              disabled={submitting}
            />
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
              <span>{isEditing ? "Save changes" : "Create account"}</span>
            )}
          </button>
        </div>
      </form>
    </DialogShell>
  );
}

export function AccountFormModal({ open, ...props }: AccountFormModalProps) {
  if (!open) return null;
  return (
    <AccountFormContent
      key={props.account?.id ?? "new-account"}
      {...props}
    />
  );
}
