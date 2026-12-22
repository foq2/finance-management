"use client";

import { useEffect, useState, type FormEvent } from "react";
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

export function AccountFormModal({
  open,
  account,
  categories = [],
  suggestedCategoryIds,
  onClose,
  onSubmit,
}: AccountFormModalProps) {
  const isEditing = Boolean(account);
  const [name, setName] = useState("");
  const [type, setType] = useState<AccountType>("asset");
  const [categoryId, setCategoryId] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setError(null);
    if (account) {
      setName(account.name);
      setType(account.type);
      setCategoryId(account.categoryId ?? "");
      setDescription(account.description ?? "");
    } else {
      setName("");
      setType("asset");
      setCategoryId(categories[0]?.id ?? suggestedCategoryIds[0] ?? "");
      setDescription("");
    }
  }, [open, account, categories, suggestedCategoryIds]);

  useEffect(() => {
    if (!open) return;
    function handleKeyDown(e: KeyboardEvent) {
      if (e.key === "Escape" && !submitting) onClose();
    }
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open, submitting, onClose]);

  if (!open) return null;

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
      setError("Category is required to link this account.");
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
  const categoryById = new Map(categories.map((c) => [c.id, c]));

  return (
    <div
      className="fixed inset-0 z-60 flex animate-fade-in items-center justify-center bg-slate-900/48 p-5 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className="max-h-[90vh] w-full max-w-[540px] animate-slide-up overflow-y-auto rounded-[18px] border border-border-subtle bg-surface shadow-[var(--shadow-lg)]">
        <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
          <div>
            <h2
              id="account-modal-title"
              className="text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
            >
              {isEditing ? "Edit Account" : "Create New Account"}
            </h2>
            <p className="mt-[3px] text-[13px] text-ink-muted">
              {isEditing
                ? "Update account details, classification, or linked category."
                : "Add a new ledger account to your chart of accounts."}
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
                className="flex items-center justify-between gap-3 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] text-danger"
                role="alert"
              >
                <div className="flex items-center gap-[9px]">
                  <AlertCircleIcon size={16} />
                  <span>{error}</span>
                </div>
              </div>
            )}

            <div className="flex flex-col gap-1.5">
              <label
                className="text-[13px] font-medium text-ink-primary"
                htmlFor="account-name"
              >
                Account Name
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
                Account Type
                <span className="ml-0.5 text-danger">*</span>
              </span>
              <div
                className="grid grid-cols-3 gap-2 md:grid-cols-5"
                role="radiogroup"
                aria-label="Account Type"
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
                      className={`flex flex-col items-center gap-1 rounded-[10px] border px-1.5 py-[9px] text-xs font-medium transition-colors ${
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
              <p className="text-[11.5px] leading-[1.45] text-ink-muted">
                <strong>{selectedMeta.label}</strong> (normal{" "}
                {selectedMeta.normalBalance} balance): {selectedMeta.hint}.
              </p>
            </div>

            <div className="flex flex-col gap-1.5">
              <label
                className="text-[13px] font-medium text-ink-primary"
                htmlFor="account-category-id"
              >
                Category
                <span className="ml-0.5 text-danger">*</span>
              </label>

              {categories.length > 0 && (
                <select
                  className={formInput}
                  value={categoryById.has(categoryId) ? categoryId : ""}
                  onChange={(e) => {
                    if (e.target.value) setCategoryId(e.target.value);
                  }}
                  disabled={submitting}
                  aria-label="Choose category"
                >
                  <option value="">Select from categories…</option>
                  {categories.map((cat) => {
                    const parent = cat.parentId
                      ? categoryById.get(cat.parentId)
                      : null;
                    return (
                      <option key={cat.id} value={cat.id}>
                        {parent ? `${parent.name} / ${cat.name}` : cat.name}
                      </option>
                    );
                  })}
                </select>
              )}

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
                      className="mono rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-[3px] text-[11px] text-ink-secondary hover:border-accent hover:text-accent"
                      onClick={() => setCategoryId(cid)}
                      disabled={submitting}
                      title={`Use category ${cid}`}
                    >
                      {shortenId(cid)}
                    </button>
                  ))}
                </div>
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
            <button
              type="submit"
              className={btnPrimary}
              disabled={submitting}
            >
              {submitting ? (
                <>
                  <span className="spinner" />
                  <span>{isEditing ? "Saving…" : "Creating…"}</span>
                </>
              ) : (
                <span>{isEditing ? "Save Changes" : "Create Account"}</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
