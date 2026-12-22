"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { accountApi, ApiClientError, categoryApi } from "../../lib/api";
import { formatDate, shortenId } from "../../lib/format";
import { btnIcon, btnIconDanger, btnPrimary, btnSecondary } from "../../lib/ui";
import type {
  Account,
  Category,
  CreateCategoryBody,
  PaginationMeta,
  UpdateCategoryBody,
} from "../../lib/types";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { CategoryFormModal } from "../../components/CategoryFormModal";
import { DeleteCategoryModal } from "../../components/DeleteCategoryModal";
import {
  AlertCircleIcon,
  CheckIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  CopyIcon,
  CornerDownRightIcon,
  EditIcon,
  FolderTreeIcon,
  ListIcon,
  PlusIcon,
  RefreshIcon,
  SearchIcon,
  TagIcon,
  TrashIcon,
} from "../../components/icons";

interface ToastItem {
  id: number;
  message: string;
  tone: "default" | "error";
}

interface TreeRow {
  category: Category;
  depth: number;
  childCount: number;
}

const DEFAULT_PAGINATION: PaginationMeta = {
  page: 1,
  pageSize: 50,
  total: 0,
  totalPages: 1,
};

export default function CategoriesPage() {
  const router = useRouter();

  const [shellReady, setShellReady] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [accounts, setAccounts] = useState<Account[]>([]);
  const [pagination, setPagination] =
    useState<PaginationMeta>(DEFAULT_PAGINATION);

  const [levelFilter, setLevelFilter] = useState<"all" | "root" | "sub">("all");
  const [viewMode, setViewMode] = useState<"tree" | "flat">("tree");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [defaultParentId, setDefaultParentId] = useState<string | null>(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(
    null,
  );
  const [toasts, setToasts] = useState<ToastItem[]>([]);

  const pushToast = useCallback(
    (message: string, tone: "default" | "error" = "default") => {
      const id = Date.now() + Math.random();
      setToasts((prev) => [...prev, { id, message, tone }]);
      window.setTimeout(() => {
        setToasts((prev) => prev.filter((t) => t.id !== id));
      }, 3200);
    },
    [],
  );

  const handleShellReady = useCallback(() => {
    setShellReady(true);
  }, []);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [catRes, accRes] = await Promise.all([
        categoryApi.list({ page, pageSize }),
        accountApi
          .list({ page: 1, pageSize: 100 })
          .catch(() => ({
            data: [] as Account[],
            pagination: DEFAULT_PAGINATION,
          })),
      ]);

      setCategories(catRes.data);
      setPagination(catRes.pagination);
      setAccounts(accRes.data);
    } catch (err) {
      if (err instanceof ApiClientError && err.statusCode === 401) {
        router.replace("/login");
        return;
      }
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load categories. Please try again.",
      );
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, router]);

  useEffect(() => {
    if (!shellReady) return;
    void loadData();
  }, [shellReady, loadData]);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const childCountById = useMemo(() => {
    const counts = new Map<string, number>();
    for (const cat of categories) {
      if (cat.parentId) {
        counts.set(cat.parentId, (counts.get(cat.parentId) ?? 0) + 1);
      }
    }
    return counts;
  }, [categories]);

  const accountsByCategoryId = useMemo(() => {
    const map = new Map<string, Account[]>();
    for (const acc of accounts) {
      if (!acc.categoryId) continue;
      const list = map.get(acc.categoryId) ?? [];
      list.push(acc);
      map.set(acc.categoryId, list);
    }
    return map;
  }, [accounts]);

  const rows: TreeRow[] = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const matchesFilter = (cat: Category): boolean => {
      if (levelFilter === "root" && cat.parentId !== null) return false;
      if (levelFilter === "sub" && cat.parentId === null) return false;
      if (!q) return true;
      const parentName = cat.parentId
        ? (categoryById.get(cat.parentId)?.name ?? "")
        : "";
      return (
        cat.name.toLowerCase().includes(q) ||
        parentName.toLowerCase().includes(q) ||
        cat.id.toLowerCase().includes(q)
      );
    };

    if (viewMode === "flat" || levelFilter !== "all" || q) {
      return categories.filter(matchesFilter).map((category) => ({
        category,
        depth: category.parentId ? 1 : 0,
        childCount: childCountById.get(category.id) ?? 0,
      }));
    }

    // Build ordered tree rows (roots followed by their nested children)
    const childrenMap = new Map<string | null, Category[]>();
    for (const cat of categories) {
      const key =
        cat.parentId && categoryById.has(cat.parentId) ? cat.parentId : null;
      const bucket = childrenMap.get(key) ?? [];
      bucket.push(cat);
      childrenMap.set(key, bucket);
    }

    const ordered: TreeRow[] = [];
    const visited = new Set<string>();

    const walk = (parentId: string | null, depth: number) => {
      const list = childrenMap.get(parentId) ?? [];
      for (const item of list) {
        if (visited.has(item.id)) continue;
        visited.add(item.id);
        ordered.push({
          category: item,
          depth,
          childCount: childCountById.get(item.id) ?? 0,
        });
        walk(item.id, Math.min(depth + 1, 4));
      }
    };

    walk(null, 0);
    return ordered;
  }, [categories, categoryById, childCountById, levelFilter, searchQuery, viewMode]);

  const metrics = useMemo(() => {
    const rootCount = categories.filter((c) => !c.parentId).length;
    const subCount = categories.length - rootCount;
    const linkedAccountCount = accounts.filter((a) =>
      categoryById.has(a.categoryId),
    ).length;

    return {
      total: pagination.total,
      rootCount,
      subCount,
      linkedAccountCount,
    };
  }, [categories, accounts, categoryById, pagination.total]);

  async function handleSaveCategory(
    payload: CreateCategoryBody | UpdateCategoryBody,
    editingId?: string,
  ) {
    if (editingId) {
      const updated = await categoryApi.update(editingId, payload);
      setCategories((prev) =>
        prev.map((item) => (item.id === editingId ? updated : item)),
      );
      pushToast(`Updated "${updated.name}"`);
    } else {
      await categoryApi.create(payload as CreateCategoryBody);
      pushToast(`Created "${payload.name}"`);
      await loadData();
    }
  }

  async function handleDeleteCategory(category: Category) {
    try {
      await categoryApi.remove(category.id);
      pushToast(`Deleted "${category.name}"`);
      await loadData();
    } catch (err) {
      pushToast(
        err instanceof Error ? err.message : "Failed to delete category",
        "error",
      );
    }
  }

  function handleCopy(value: string, label: string) {
    navigator.clipboard
      ?.writeText(value)
      .then(() => pushToast(`${label} copied to clipboard`))
      .catch(() => pushToast(`Unable to copy ${label}`, "error"));
  }

  function openCreateModal(parentId: string | null = null) {
    setEditingCategory(null);
    setDefaultParentId(parentId);
    setFormOpen(true);
  }

  const startItem =
    pagination.total === 0 ? 0 : (pagination.page - 1) * pagination.pageSize + 1;
  const endItem = Math.min(
    pagination.page * pagination.pageSize,
    pagination.total,
  );

  return (
    <WorkspaceShell
      onReady={handleShellReady}
      mobileAction={
        <button
          type="button"
          className={`${btnPrimary} !h-[34px] !px-[11px] !text-[12.5px]`}
          onClick={() => openCreateModal(null)}
        >
          <PlusIcon size={14} />
          <span>New</span>
        </button>
      }
    >
      <header className="mb-6 flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-start">
        <div>
          <h1 className="mb-1 text-2xl font-semibold tracking-[-0.025em] text-ink-primary">
            Categories
          </h1>
          <p className="text-[13.5px] text-ink-muted">
            Structure your chart of accounts with hierarchical root groups and
            subcategories.
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-start gap-2.5">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={btnPrimary}
            onClick={() => openCreateModal(null)}
          >
            <PlusIcon size={15} />
            <span>New Category</span>
          </button>
        </div>
      </header>

      {/* Summary KPI Row */}
      <section
        className="mb-[22px] grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4"
        aria-label="Category summary"
      >
        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Total Categories
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-ink-primary">
            {metrics.total}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Active classification nodes
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Root Groups
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-ink-primary">
            {metrics.rootCount}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Top-level parent categories
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Subcategories
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-ink-primary">
            {metrics.subCount}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Nested child groups
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-5 py-[18px] shadow-[var(--shadow-xs)]">
          <div className="mb-2 text-xs font-medium text-ink-muted">
            Linked Accounts
          </div>
          <div className="mono mb-1 text-[22px] font-semibold tracking-[-0.025em] text-[var(--type-asset-fg)]">
            {metrics.linkedAccountCount}
          </div>
          <div className="text-[11.5px] text-ink-muted">
            Accounts assigned to categories
          </div>
        </div>
      </section>

      {/* Categories Table Card */}
      <section className="overflow-hidden rounded-[14px] border border-border-subtle bg-surface shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-[18px] py-3.5">
          <div
            className="flex flex-wrap items-center gap-1 rounded-[10px] border border-border-subtle bg-surface-subtle p-[3px]"
            role="tablist"
            aria-label="Filter category hierarchy level"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "root", label: "Root Groups" },
                { id: "sub", label: "Subcategories" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={levelFilter === tab.id}
                className={`h-[30px] rounded-[7px] border-none px-[11px] text-[12.5px] font-medium transition-all ${
                  levelFilter === tab.id
                    ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                    : "bg-transparent text-ink-secondary hover:text-ink-primary"
                }`}
                onClick={() => setLevelFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div
              className="inline-flex items-center gap-0.5 rounded-[10px] border border-border-subtle bg-surface-subtle p-[3px]"
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                className={`inline-flex h-7 items-center gap-[5px] rounded-[7px] border-none px-2.5 text-xs font-medium transition-colors ${
                  viewMode === "tree"
                    ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                    : "bg-transparent text-ink-secondary hover:text-ink-primary"
                }`}
                onClick={() => setViewMode("tree")}
              >
                <FolderTreeIcon size={14} />
                <span>Hierarchy</span>
              </button>
              <button
                type="button"
                className={`inline-flex h-7 items-center gap-[5px] rounded-[7px] border-none px-2.5 text-xs font-medium transition-colors ${
                  viewMode === "flat"
                    ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                    : "bg-transparent text-ink-secondary hover:text-ink-primary"
                }`}
                onClick={() => setViewMode("flat")}
              >
                <ListIcon size={14} />
                <span>Flat</span>
              </button>
            </div>

            <div className="relative w-full max-w-full md:w-[260px]">
              <SearchIcon
                size={15}
                className="pointer-events-none absolute left-[11px] top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                className="h-9 w-full rounded-[10px] border border-border-subtle bg-surface-subtle pl-[34px] pr-3 text-[13px] outline-none transition-[background-color,border-color,box-shadow] focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_var(--accent-primary-ring)]"
                placeholder="Search category or ID…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search categories"
              />
            </div>
          </div>
        </div>

        {error && (
          <div
            className="mx-[18px] my-4 flex items-center justify-between gap-3 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] text-danger"
            role="alert"
          >
            <div className="flex items-center gap-[9px]">
              <AlertCircleIcon size={16} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className={`${btnSecondary} !h-[30px] !text-xs`}
              onClick={() => void loadData()}
            >
              Retry
            </button>
          </div>
        )}

        <div className="w-full overflow-x-auto">
          {loading ? (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-[0.05em] text-ink-muted">
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Category
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Parent
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Linked Accounts
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Category ID
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Updated
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton h-[15px] w-[170px]" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton h-[22px] w-24 !rounded-full" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton h-[22px] w-[130px]" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton h-[22px] w-28" />
                    </td>
                    <td className="px-[18px] py-3.5 align-middle">
                      <div className="skeleton h-[13px] w-[82px]" />
                    </td>
                    <td className="px-[18px] py-3.5 text-right align-middle">
                      <div className="skeleton ml-auto h-6 w-[88px]" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : rows.length === 0 ? (
            <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
              <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-[14px] border border-border-subtle bg-surface-subtle text-ink-muted">
                <TagIcon size={22} />
              </div>
              <h3 className="text-[15px] font-semibold text-ink-primary">
                {searchQuery || levelFilter !== "all"
                  ? "No matching categories"
                  : "No categories yet"}
              </h3>
              <p className="mb-2 max-w-[360px] text-[13.5px] leading-normal text-ink-muted">
                {searchQuery || levelFilter !== "all"
                  ? "Try clearing your search or switching the hierarchy filter."
                  : "Create root categories like Assets, Liabilities, or Living Expenses to organize your accounts."}
              </p>
              {searchQuery || levelFilter !== "all" ? (
                <button
                  type="button"
                  className={btnSecondary}
                  onClick={() => {
                    setSearchQuery("");
                    setLevelFilter("all");
                  }}
                >
                  Clear filters
                </button>
              ) : (
                <button
                  type="button"
                  className={btnPrimary}
                  onClick={() => openCreateModal(null)}
                >
                  <PlusIcon size={15} />
                  <span>Create Category</span>
                </button>
              )}
            </div>
          ) : (
            <table className="w-full border-collapse text-left">
              <thead>
                <tr className="border-b border-border-subtle bg-surface-subtle text-[11.5px] font-semibold uppercase tracking-[0.05em] text-ink-muted">
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Category
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Parent
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Linked Accounts
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Category ID
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px]">
                    Updated
                  </th>
                  <th className="whitespace-nowrap px-[18px] py-[11px] text-right">
                    Actions
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-subtle">
                {rows.map(({ category, depth, childCount }) => {
                  const parent = category.parentId
                    ? categoryById.get(category.parentId)
                    : null;
                  const linked = accountsByCategoryId.get(category.id) ?? [];
                  const showIndent =
                    viewMode === "tree" &&
                    levelFilter === "all" &&
                    !searchQuery &&
                    depth > 0;

                  return (
                    <tr
                      key={category.id}
                      className="cursor-pointer transition-colors hover:bg-surface-subtle"
                    >
                      <td className="px-[18px] py-3.5 align-middle">
                        <div
                          className="flex min-w-[220px] items-center gap-2"
                          style={{
                            paddingLeft: showIndent ? depth * 22 : 0,
                          }}
                        >
                          {showIndent && (
                            <CornerDownRightIcon
                              size={14}
                              className="shrink-0 text-ink-muted"
                            />
                          )}
                          <span className="text-[13.5px] font-semibold text-ink-primary">
                            {category.name}
                          </span>
                          {childCount > 0 && (
                            <span
                              className="tabular inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-surface-hover px-1.5 text-[11px] font-semibold text-ink-secondary"
                              title={`${childCount} subcategories`}
                            >
                              {childCount} sub
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-[18px] py-3.5 align-middle">
                        {parent ? (
                          <span className="inline-flex items-center gap-[5px] rounded-full border border-[var(--type-income-border)] bg-accent-soft px-[9px] py-[3px] text-xs font-medium text-accent">
                            {parent.name}
                          </span>
                        ) : (
                          <span className="inline-flex items-center gap-[5px] rounded-full border border-border-subtle bg-surface-subtle px-[9px] py-[3px] text-[11.5px] font-medium text-ink-secondary">
                            Root group
                          </span>
                        )}
                      </td>

                      <td className="px-[18px] py-3.5 align-middle">
                        {linked.length === 0 ? (
                          <span className="whitespace-nowrap text-[12.5px] text-ink-muted">
                            —
                          </span>
                        ) : (
                          <div className="flex flex-wrap items-center gap-1.5">
                            {linked.slice(0, 2).map((acc) => (
                              <span
                                key={acc.id}
                                className="inline-flex items-center gap-1 rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[11.5px] text-ink-secondary"
                              >
                                {acc.name}
                              </span>
                            ))}
                            {linked.length > 2 && (
                              <span className="tabular inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-surface-hover px-1.5 text-[11px] font-semibold text-ink-secondary">
                                +{linked.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td className="px-[18px] py-3.5 align-middle">
                        <button
                          type="button"
                          className="mono inline-flex items-center gap-[5px] rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-[3px] text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                          onClick={() => handleCopy(category.id, "Category ID")}
                          title={category.id}
                        >
                          <span>{shortenId(category.id)}</span>
                          <CopyIcon size={12} />
                        </button>
                      </td>

                      <td className="tabular whitespace-nowrap px-[18px] py-3.5 align-middle text-[12.5px] text-ink-muted">
                        {formatDate(category.updatedAt)}
                      </td>

                      <td className="px-[18px] py-3.5 text-right align-middle">
                        <div className="inline-flex items-center justify-end gap-1">
                          <button
                            type="button"
                            className={btnIcon}
                            title={`Add subcategory under ${category.name}`}
                            aria-label={`Add subcategory under ${category.name}`}
                            onClick={() => openCreateModal(category.id)}
                          >
                            <PlusIcon size={15} />
                          </button>
                          <button
                            type="button"
                            className={btnIcon}
                            title="Edit category"
                            aria-label={`Edit ${category.name}`}
                            onClick={() => {
                              setEditingCategory(category);
                              setDefaultParentId(null);
                              setFormOpen(true);
                            }}
                          >
                            <EditIcon size={15} />
                          </button>
                          <button
                            type="button"
                            className={btnIconDanger}
                            title="Delete category"
                            aria-label={`Delete ${category.name}`}
                            onClick={() => setDeletingCategory(category)}
                          >
                            <TrashIcon size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border-subtle bg-surface-subtle px-[18px] py-[13px] text-[12.5px] text-ink-muted">
          <span className="tabular">
            Showing{" "}
            <strong>
              {startItem}–{endItem}
            </strong>{" "}
            of <strong>{pagination.total}</strong> categories
          </span>

          <div className="flex items-center gap-2.5">
            <label className="inline-flex items-center gap-1.5">
              <span>Rows</span>
              <select
                className="h-[30px] rounded-[6px] border border-border-default bg-surface px-2 text-[12.5px] text-ink-primary"
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(1);
                }}
              >
                <option value={20}>20</option>
                <option value={50}>50</option>
                <option value={100}>100</option>
              </select>
            </label>

            <span className="tabular">
              Page {pagination.page} of {Math.max(1, pagination.totalPages)}
            </span>

            <div className="inline-flex items-center gap-1">
              <button
                type="button"
                className="inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1 rounded-[6px] border border-border-default bg-surface px-2 text-[12.5px] font-medium text-ink-secondary hover:not-disabled:bg-surface-hover hover:not-disabled:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45"
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeftIcon size={15} />
              </button>
              <button
                type="button"
                className="inline-flex h-[30px] min-w-[30px] items-center justify-center gap-1 rounded-[6px] border border-border-default bg-surface px-2 text-[12.5px] font-medium text-ink-secondary hover:not-disabled:bg-surface-hover hover:not-disabled:text-ink-primary disabled:cursor-not-allowed disabled:opacity-45"
                disabled={pagination.page >= pagination.totalPages || loading}
                onClick={() => setPage((p) => p + 1)}
                aria-label="Next page"
              >
                <ChevronRightIcon size={15} />
              </button>
            </div>
          </div>
        </div>
      </section>

      <CategoryFormModal
        open={formOpen}
        category={editingCategory}
        defaultParentId={defaultParentId}
        allCategories={categories}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveCategory}
      />

      <DeleteCategoryModal
        category={deletingCategory}
        childCount={
          deletingCategory ? (childCountById.get(deletingCategory.id) ?? 0) : 0
        }
        linkedAccountCount={
          deletingCategory
            ? (accountsByCategoryId.get(deletingCategory.id)?.length ?? 0)
            : 0
        }
        onClose={() => setDeletingCategory(null)}
        onConfirm={handleDeleteCategory}
      />

      {toasts.length > 0 && (
        <div
          className="fixed bottom-5 right-5 z-80 flex max-w-[340px] flex-col gap-2"
          role="status"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`flex animate-slide-up items-center gap-[9px] rounded-[10px] px-3.5 py-[11px] text-[13px] font-medium text-white shadow-[var(--shadow-md)] ${
                toast.tone === "error" ? "bg-danger" : "bg-dark"
              }`}
            >
              {toast.tone === "error" ? (
                <AlertCircleIcon size={15} />
              ) : (
                <CheckIcon size={15} />
              )}
              <span>{toast.message}</span>
            </div>
          ))}
        </div>
      )}
    </WorkspaceShell>
  );
}
