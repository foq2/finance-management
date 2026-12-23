"use client";

import type { PaginationMeta } from "../lib/types";
import { ChevronLeftIcon, ChevronRightIcon } from "./icons";

interface PaginationBarProps {
  pagination: PaginationMeta;
  pageSize: number;
  pageSizeOptions?: readonly number[];
  itemLabel: string;
  filteredCount?: number;
  isClientFiltered?: boolean;
  loading?: boolean;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

export function PaginationBar({
  pagination,
  pageSize,
  pageSizeOptions = [10, 20, 50],
  itemLabel,
  filteredCount,
  isClientFiltered = false,
  loading = false,
  onPageChange,
  onPageSizeChange,
}: PaginationBarProps) {
  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const endItem = Math.min(
    pagination.page * pagination.pageSize,
    pagination.total,
  );
  const totalPages = Math.max(1, pagination.totalPages);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle px-4 py-3 text-[12.5px] text-ink-muted sm:px-[18px]">
      <span className="tabular">
        {isClientFiltered && filteredCount !== undefined ? (
          <>
            Showing <strong className="text-ink-primary">{filteredCount}</strong>{" "}
            matching on this page ({pagination.total} total {itemLabel})
          </>
        ) : (
          <>
            Showing{" "}
            <strong className="text-ink-primary">
              {startItem}–{endItem}
            </strong>{" "}
            of <strong className="text-ink-primary">{pagination.total}</strong>{" "}
            {itemLabel}
          </>
        )}
      </span>

      <div className="flex flex-wrap items-center gap-2.5">
        <label className="inline-flex items-center gap-1.5">
          <span>Rows</span>
          <select
            className="h-[30px] rounded-[7px] border border-border-default bg-surface px-2 text-[12.5px] text-ink-primary"
            value={pageSize}
            onChange={(e) => onPageSizeChange(Number(e.target.value))}
            disabled={loading}
          >
            {pageSizeOptions.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </label>

        <span className="tabular">
          Page {pagination.page} of {totalPages}
        </span>

        <div className="inline-flex items-center gap-1">
          <button
            type="button"
            className="inline-flex h-[30px] min-w-[30px] items-center justify-center rounded-[7px] border border-border-default bg-surface px-2 text-[12.5px] font-medium text-ink-secondary transition-colors hover:not-disabled:bg-surface-hover hover:not-disabled:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45"
            disabled={pagination.page <= 1 || loading}
            onClick={() => onPageChange(Math.max(1, pagination.page - 1))}
            aria-label="Previous page"
          >
            <ChevronLeftIcon size={15} />
          </button>
          <button
            type="button"
            className="inline-flex h-[30px] min-w-[30px] items-center justify-center rounded-[7px] border border-border-default bg-surface px-2 text-[12.5px] font-medium text-ink-secondary transition-colors hover:not-disabled:bg-surface-hover hover:not-disabled:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45"
            disabled={pagination.page >= totalPages || loading}
            onClick={() => onPageChange(pagination.page + 1)}
            aria-label="Next page"
          >
            <ChevronRightIcon size={15} />
          </button>
        </div>
      </div>
    </div>
  );
}
