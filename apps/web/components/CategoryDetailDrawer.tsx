"use client";

import Link from "next/link";
import {
  ACCOUNT_TYPE_META,
  type Account,
  type Category,
} from "../lib/types";
import { formatDateTime } from "../lib/format";
import {
  ACCOUNT_TYPE_BADGE,
  btnDanger,
  btnIcon,
  btnSecondary,
} from "../lib/ui";
import { DialogShell } from "./DialogShell";
import {
  ArrowUpRightIcon,
  CloseIcon,
  CopyIcon,
  EditIcon,
  PlusIcon,
  TrashIcon,
} from "./icons";

interface CategoryDetailDrawerProps {
  category: Category | null;
  parentPath: string | null;
  subcategories: Category[];
  linkedAccounts: Account[];
  onClose: () => void;
  onSelectCategory: (category: Category) => void;
  onAddSubcategory: (parentId: string) => void;
  onEdit: (category: Category) => void;
  onDelete: (category: Category) => void;
  onCopy: (text: string, label: string) => void;
}

export function CategoryDetailDrawer({
  category,
  parentPath,
  subcategories,
  linkedAccounts,
  onClose,
  onSelectCategory,
  onAddSubcategory,
  onEdit,
  onDelete,
  onCopy,
}: CategoryDetailDrawerProps) {
  if (!category) return null;

  return (
    <DialogShell
      open={Boolean(category)}
      onClose={onClose}
      labelledBy="category-drawer-title"
      variant="drawer"
      maxWidthClass="max-w-[460px]"
    >
      <div className="flex items-start justify-between gap-3 border-b border-border-subtle px-[22px] pb-4 pt-5">
        <div className="min-w-0">
          <h2
            id="category-drawer-title"
            className="truncate text-[17px] font-semibold tracking-[-0.02em] text-ink-primary"
          >
            {category.name}
          </h2>
          <p className="mt-1 text-[13px] text-ink-muted">
            {parentPath ? `Under ${parentPath}` : "Top-level root group"}
          </p>
        </div>
        <button
          type="button"
          className={btnIcon}
          onClick={onClose}
          aria-label="Close inspector"
        >
          <CloseIcon size={18} />
        </button>
      </div>

      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-[22px] py-5">
        <section className="grid grid-cols-2 gap-3">
          <div className="rounded-[12px] border border-border-subtle bg-surface-subtle px-4 py-3">
            <div className="text-[12px] text-ink-muted">Subcategories</div>
            <div className="tabular mt-0.5 text-[22px] font-semibold text-ink-primary">
              {subcategories.length}
            </div>
          </div>
          <div className="rounded-[12px] border border-border-subtle bg-surface-subtle px-4 py-3">
            <div className="text-[12px] text-ink-muted">Linked accounts</div>
            <div className="tabular mt-0.5 text-[22px] font-semibold text-ink-primary">
              {linkedAccounts.length}
            </div>
          </div>
        </section>

        <section>
          <div className="mb-2 flex items-center justify-between gap-2">
            <span className="text-[12.5px] font-medium text-ink-secondary">
              Subcategories
            </span>
            <button
              type="button"
              className="inline-flex items-center gap-1 rounded-[6px] px-2 py-0.5 text-[12px] font-medium text-accent transition-colors hover:bg-accent-soft"
              onClick={() => {
                onClose();
                onAddSubcategory(category.id);
              }}
            >
              <PlusIcon size={13} />
              <span>Add subcategory</span>
            </button>
          </div>
          {subcategories.length === 0 ? (
            <div className="rounded-[12px] border border-border-subtle bg-surface-subtle px-4 py-3 text-[13px] text-ink-muted">
              No direct subcategories yet.
            </div>
          ) : (
            <div className="divide-y divide-border-subtle rounded-[12px] border border-border-subtle bg-surface">
              {subcategories.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  className="flex w-full items-center justify-between px-4 py-2.5 text-left text-[13.5px] font-medium text-ink-primary transition-colors hover:bg-surface-subtle"
                  onClick={() => onSelectCategory(child)}
                >
                  <span>{child.name}</span>
                  <span className="text-[12px] text-ink-muted">Inspect</span>
                </button>
              ))}
            </div>
          )}
        </section>

        <section>
          <div className="mb-2 text-[12.5px] font-medium text-ink-secondary">
            Linked accounts
          </div>
          {linkedAccounts.length === 0 ? (
            <div className="rounded-[12px] border border-border-subtle bg-surface-subtle px-4 py-3 text-[13px] text-ink-muted">
              No accounts assigned to this category yet.
            </div>
          ) : (
            <div className="divide-y divide-border-subtle rounded-[12px] border border-border-subtle bg-surface">
              {linkedAccounts.map((acc) => (
                <Link
                  key={acc.id}
                  href={`/transactions?accountId=${encodeURIComponent(acc.id)}`}
                  className="flex items-center justify-between gap-3 px-4 py-2.5 transition-colors hover:bg-surface-subtle"
                  onClick={onClose}
                >
                  <div className="min-w-0">
                    <div className="truncate text-[13.5px] font-medium text-ink-primary">
                      {acc.name}
                    </div>
                    <span
                      className={`mt-1 inline-flex items-center rounded-full border px-2 py-0.5 text-[11px] font-medium ${ACCOUNT_TYPE_BADGE[acc.type]}`}
                    >
                      {ACCOUNT_TYPE_META[acc.type].label}
                    </span>
                  </div>
                  <ArrowUpRightIcon
                    size={15}
                    className="shrink-0 text-ink-muted"
                  />
                </Link>
              ))}
            </div>
          )}
        </section>

        <section className="flex flex-col divide-y divide-border-subtle rounded-[12px] border border-border-subtle bg-surface">
          <div className="flex flex-col gap-1.5 px-4 py-3">
            <span className="text-[12px] font-medium text-ink-muted">
              Category ID
            </span>
            <div>
              <button
                type="button"
                className="mono inline-flex max-w-full items-center gap-1.5 rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                onClick={() => onCopy(category.id, "Category ID")}
              >
                <span className="truncate">{category.id}</span>
                <CopyIcon size={12} className="shrink-0" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3 px-4 py-3">
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] font-medium text-ink-muted">
                Created
              </span>
              <span className="tabular text-[13px] text-ink-primary">
                {formatDateTime(category.createdAt)}
              </span>
            </div>
            <div className="flex flex-col gap-0.5">
              <span className="text-[12px] font-medium text-ink-muted">
                Last updated
              </span>
              <span className="tabular text-[13px] text-ink-primary">
                {formatDateTime(category.updatedAt)}
              </span>
            </div>
          </div>
        </section>
      </div>

      <div className="flex items-center justify-end gap-2.5 border-t border-border-subtle bg-surface-subtle px-[22px] py-3.5">
        <button
          type="button"
          className={btnSecondary}
          onClick={() => {
            onClose();
            onEdit(category);
          }}
        >
          <EditIcon size={15} />
          <span>Edit</span>
        </button>
        <button
          type="button"
          className={btnDanger}
          onClick={() => {
            onClose();
            onDelete(category);
          }}
        >
          <TrashIcon size={15} />
          <span>Delete</span>
        </button>
      </div>
    </DialogShell>
  );
}
