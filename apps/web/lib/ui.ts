import type { AccountType } from "./types";

export const btnPrimary =
  "inline-flex h-[38px] items-center justify-center gap-2 rounded-[10px] border border-transparent bg-accent px-4 text-[13.5px] font-medium text-white shadow-[var(--shadow-xs)] transition-[background-color,opacity] hover:not-disabled:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-60";

export const btnSecondary =
  "inline-flex h-[38px] items-center justify-center gap-2 rounded-[10px] border border-border-default bg-surface px-3.5 text-[13.5px] font-medium text-ink-secondary transition-colors hover:not-disabled:border-border-strong hover:not-disabled:bg-surface-hover hover:not-disabled:text-ink-primary disabled:cursor-not-allowed disabled:opacity-55";

export const btnDanger =
  "inline-flex h-[38px] items-center justify-center gap-2 rounded-[10px] border border-transparent bg-danger px-4 text-[13.5px] font-medium text-white transition-[background-color,opacity] hover:not-disabled:bg-danger-hover disabled:cursor-not-allowed disabled:opacity-60";

export const btnIcon =
  "inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-transparent bg-transparent text-ink-muted transition-colors hover:border-border-subtle hover:bg-surface-hover hover:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45";

export const btnIconDanger =
  "inline-flex h-8 w-8 items-center justify-center rounded-[8px] border border-transparent bg-transparent text-ink-muted transition-colors hover:border-danger-border hover:bg-danger-soft hover:text-danger disabled:cursor-not-allowed disabled:opacity-45";

export const formInput =
  "h-10 w-full rounded-[10px] border border-border-default bg-surface px-3 py-2 text-[13.5px] text-ink-primary transition-[border-color,box-shadow] placeholder:text-ink-muted/75 hover:border-border-strong focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none disabled:bg-surface-subtle disabled:text-ink-muted";

export const formTextarea =
  "min-h-[84px] w-full resize-y rounded-[10px] border border-border-default bg-surface px-3 py-2 text-[13.5px] leading-normal text-ink-primary transition-[border-color,box-shadow] placeholder:text-ink-muted/75 hover:border-border-strong focus:border-accent focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none disabled:bg-surface-subtle disabled:text-ink-muted";

export const tableHeadRow =
  "border-b border-border-subtle bg-surface-subtle text-[12px] font-medium text-ink-muted";

export const ACCOUNT_TYPE_BADGE: Record<AccountType, string> = {
  asset:
    "text-[var(--type-asset-fg)] bg-[var(--type-asset-bg)] border-[var(--type-asset-border)]",
  liability:
    "text-[var(--type-liability-fg)] bg-[var(--type-liability-bg)] border-[var(--type-liability-border)]",
  equity:
    "text-[var(--type-equity-fg)] bg-[var(--type-equity-bg)] border-[var(--type-equity-border)]",
  income:
    "text-[var(--type-income-fg)] bg-[var(--type-income-bg)] border-[var(--type-income-border)]",
  expense:
    "text-[var(--type-expense-fg)] bg-[var(--type-expense-bg)] border-[var(--type-expense-border)]",
};
