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
import { AlertCircleIcon, CloseIcon } from "./icons";
import styles from "../app/accounts/accounts.module.css";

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
      className={styles.overlay}
      role="dialog"
      aria-modal="true"
      aria-labelledby="account-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget && !submitting) onClose();
      }}
    >
      <div className={styles.modal}>
        <div className={styles.modalHeader}>
          <div>
            <h2 id="account-modal-title" className={styles.modalTitle}>
              {isEditing ? "Edit Account" : "Create New Account"}
            </h2>
            <p className={styles.modalSubtitle}>
              {isEditing
                ? "Update account details, classification, or linked category."
                : "Add a new ledger account to your chart of accounts."}
            </p>
          </div>
          <button
            type="button"
            className={styles.iconBtn}
            onClick={onClose}
            disabled={submitting}
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate>
          <div className={styles.modalBody}>
            {error && (
              <div
                className={styles.errorBox}
                style={{ margin: 0 }}
                role="alert"
              >
                <div className={styles.errorBoxLeft}>
                  <AlertCircleIcon size={16} />
                  <span>{error}</span>
                </div>
              </div>
            )}

            <div className={styles.formField}>
              <label className={styles.formLabel} htmlFor="account-name">
                Account Name
                <span className={styles.requiredMark}>*</span>
              </label>
              <input
                id="account-name"
                type="text"
                autoFocus
                className={styles.formInput}
                placeholder="e.g., Primary Checking, Visa Card, Salary"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={submitting}
              />
            </div>

            <div className={styles.formField}>
              <span className={styles.formLabel}>
                Account Type
                <span className={styles.requiredMark}>*</span>
              </span>
              <div
                className={styles.typeGrid}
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
                      className={`${styles.typeOption} ${
                        selected ? styles.typeOptionSelected : ""
                      }`}
                      onClick={() => setType(item)}
                      disabled={submitting}
                    >
                      <span>{meta.label}</span>
                    </button>
                  );
                })}
              </div>
              <p className={styles.fieldHint}>
                <strong>{selectedMeta.label}</strong> (normal{" "}
                {selectedMeta.normalBalance} balance): {selectedMeta.hint}.
              </p>
            </div>

            <div className={styles.formField}>
              <label className={styles.formLabel} htmlFor="account-category-id">
                Category
                <span className={styles.requiredMark}>*</span>
              </label>

              {categories.length > 0 && (
                <select
                  className={styles.formInput}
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
                className={`${styles.formInput} mono`}
                placeholder="UUID of the category this account belongs to"
                value={categoryId}
                onChange={(e) => setCategoryId(e.target.value)}
                disabled={submitting}
              />

              {categories.length === 0 && suggestedCategoryIds.length > 0 && (
                <div className={styles.chipRow}>
                  {suggestedCategoryIds.slice(0, 4).map((cid) => (
                    <button
                      key={cid}
                      type="button"
                      className={`${styles.suggestionChip} mono`}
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

            <div className={styles.formField}>
              <label className={styles.formLabel} htmlFor="account-description">
                Description
              </label>
              <textarea
                id="account-description"
                className={styles.formTextarea}
                placeholder="Optional notes about how this account is used…"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                disabled={submitting}
              />
            </div>
          </div>

          <div className={styles.modalFooter}>
            <button
              type="button"
              className={styles.secondaryBtn}
              onClick={onClose}
              disabled={submitting}
            >
              Cancel
            </button>
            <button
              type="submit"
              className={styles.primaryBtn}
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
