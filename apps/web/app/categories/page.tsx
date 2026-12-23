"use client";

import { useCallback, useMemo, useState } from "react";
import Link from "next/link";
import { useQueryClient } from "@tanstack/react-query";
import { useSession } from "../../lib/auth";
import { formatDate, shortenId } from "../../lib/format";
import {
  queryKeys,
  useAccountsQuery,
  useCategoriesQuery,
  useCreateCategoryMutation,
  useDeleteCategoryMutation,
  useUpdateCategoryMutation,
} from "../../lib/queries";
import {
  btnIcon,
  btnIconDanger,
  btnPrimary,
  btnSecondary,
  tableHeadRow,
} from "../../lib/ui";
import { useToasts } from "../../lib/use-toasts";
import type {
  Account,
  Category,
  CreateCategoryBody,
  PaginationMeta,
  UpdateCategoryBody,
} from "../../lib/types";
import { WorkspaceShell } from "../../components/WorkspaceShell";
import { CategoryFormModal } from "../../components/CategoryFormModal";
import { CategoryDetailDrawer } from "../../components/CategoryDetailDrawer";
import { DeleteCategoryModal } from "../../components/DeleteCategoryModal";
import { PaginationBar } from "../../components/PaginationBar";
import { ToastList } from "../../components/ToastList";
import {
  AlertCircleIcon,
  CloseIcon,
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
  const queryClient = useQueryClient();
  const session = useSession();
  const hasSession = Boolean(session);
  const { toasts, pushToast, dismissToast } = useToasts();

  const [levelFilter, setLevelFilter] = useState<"all" | "root" | "sub">("all");
  const [viewMode, setViewMode] = useState<"tree" | "flat">("tree");
  const [searchQuery, setSearchQuery] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(50);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCategory, setEditingCategory] = useState<Category | null>(null);
  const [defaultParentId, setDefaultParentId] = useState<string | null>(null);
  const [inspectingCategoryId, setInspectingCategoryId] = useState<
    string | null
  >(null);
  const [deletingCategory, setDeletingCategory] = useState<Category | null>(
    null,
  );

  const categoriesQuery = useCategoriesQuery({ page, pageSize }, hasSession);
  const accountsQuery = useAccountsQuery(
    { page: 1, pageSize: 100 },
    hasSession,
  );

  const categories = useMemo(
    () => categoriesQuery.data?.data ?? [],
    [categoriesQuery.data],
  );
  const pagination = categoriesQuery.data?.pagination ?? DEFAULT_PAGINATION;
  const accounts = useMemo(
    () => accountsQuery.data?.data ?? [],
    [accountsQuery.data],
  );

  const createCategoryMutation = useCreateCategoryMutation();
  const updateCategoryMutation = useUpdateCategoryMutation();
  const deleteCategoryMutation = useDeleteCategoryMutation();

  const loading = categoriesQuery.isPending;
  const refreshing = categoriesQuery.isFetching || accountsQuery.isFetching;
  const error = categoriesQuery.error
    ? categoriesQuery.error instanceof Error
      ? categoriesQuery.error.message
      : "Unable to load categories. Please try again."
    : null;

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories],
  );

  const childrenByParentId = useMemo(() => {
    const map = new Map<string, Category[]>();
    for (const cat of categories) {
      if (!cat.parentId) continue;
      const list = map.get(cat.parentId) ?? [];
      list.push(cat);
      map.set(cat.parentId, list);
    }
    return map;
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

  const getParentPath = useCallback(
    (category: Category): string | null => {
      if (!category.parentId) return null;
      const parts: string[] = [];
      let cursor = categoryById.get(category.parentId);
      let guard = 0;
      while (cursor && guard < 6) {
        parts.unshift(cursor.name);
        cursor = cursor.parentId
          ? categoryById.get(cursor.parentId)
          : undefined;
        guard += 1;
      }
      return parts.length > 0 ? parts.join(" / ") : null;
    },
    [categoryById],
  );

  const trimmedSearch = searchQuery.trim();
  const isFiltered = trimmedSearch.length > 0 || levelFilter !== "all";

  const rows: TreeRow[] = useMemo(() => {
    const q = trimmedSearch.toLowerCase();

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
        childCount: childrenByParentId.get(category.id)?.length ?? 0,
      }));
    }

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
          childCount: childrenByParentId.get(item.id)?.length ?? 0,
        });
        walk(item.id, Math.min(depth + 1, 4));
      }
    };

    walk(null, 0);
    return ordered;
  }, [
    categories,
    categoryById,
    childrenByParentId,
    levelFilter,
    trimmedSearch,
    viewMode,
  ]);

  const metrics = useMemo(() => {
    const visibleCategories = rows.map((r) => r.category);
    const visibleIds = new Set(visibleCategories.map((c) => c.id));
    const rootCount = visibleCategories.filter((c) => !c.parentId).length;
    const subCount = visibleCategories.length - rootCount;
    const linkedAccountCount = accounts.filter((a) =>
      visibleIds.has(a.categoryId),
    ).length;

    return {
      total: isFiltered ? visibleCategories.length : pagination.total,
      rootCount,
      subCount,
      linkedAccountCount,
    };
  }, [rows, accounts, isFiltered, pagination.total]);

  const inspectingCategory = useMemo(
    () =>
      inspectingCategoryId
        ? (categoryById.get(inspectingCategoryId) ?? null)
        : null,
    [categoryById, inspectingCategoryId],
  );

  async function handleRefresh() {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: queryKeys.categories.all }),
      queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all }),
    ]);
  }

  async function handleSaveCategory(
    payload: CreateCategoryBody | UpdateCategoryBody,
    editingId?: string,
  ) {
    if (editingId) {
      const updated = await updateCategoryMutation.mutateAsync({
        id: editingId,
        body: payload,
      });
      pushToast(`Updated "${updated.name}"`);
    } else {
      await createCategoryMutation.mutateAsync(payload as CreateCategoryBody);
      pushToast(`Created "${payload.name}"`);
    }
  }

  async function handleDeleteCategory(category: Category) {
    try {
      await deleteCategoryMutation.mutateAsync(category.id);
      pushToast(`Deleted "${category.name}"`);
      if (inspectingCategoryId === category.id) {
        setInspectingCategoryId(null);
      }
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
      .then(() => pushToast(`${label} copied`))
      .catch(() => pushToast(`Unable to copy ${label}`, "error"));
  }

  function openCreateModal(parentId: string | null = null) {
    setEditingCategory(null);
    setDefaultParentId(parentId);
    setFormOpen(true);
  }

  return (
    <WorkspaceShell
      mobileAction={
        <button
          type="button"
          className={`${btnPrimary} !h-[34px] !px-3 !text-[12.5px]`}
          onClick={() => openCreateModal(null)}
        >
          <PlusIcon size={14} />
          <span>New</span>
        </button>
      }
    >
      <header className="mb-6 flex flex-col items-stretch justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="mb-1 text-[24px] font-semibold tracking-[-0.025em] text-ink-primary">
            Categories
          </h1>
          <p className="text-[14px] text-ink-muted">
            Structure your chart of accounts with hierarchical root groups and
            subcategories.
          </p>
        </div>

        <div className="flex shrink-0 items-center justify-start gap-2.5">
          <button
            type="button"
            className={btnSecondary}
            onClick={() => void handleRefresh()}
            disabled={refreshing}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={`${btnPrimary} !hidden md:!inline-flex`}
            onClick={() => openCreateModal(null)}
          >
            <PlusIcon size={15} />
            <span>New category</span>
          </button>
        </div>
      </header>

      {/* Reconciled KPI Row */}
      <section
        className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4 lg:gap-3.5"
        aria-label="Category summary"
      >
        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            {isFiltered ? "Matching categories" : "Total categories"}
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-ink-primary sm:text-[24px]">
            {metrics.total}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            {isFiltered
              ? `Filtered from ${pagination.total} total`
              : "Active classification nodes"}
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Root groups
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-ink-primary sm:text-[24px]">
            {metrics.rootCount}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            Top-level parent categories
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Subcategories
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-ink-primary sm:text-[24px]">
            {metrics.subCount}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            Nested child groups
          </div>
        </div>

        <div className="rounded-[14px] border border-border-subtle bg-surface px-4 py-3.5 shadow-[var(--shadow-xs)] sm:px-5 sm:py-4">
          <div className="mb-1 text-[12px] font-medium text-ink-muted sm:mb-1.5 sm:text-[12.5px]">
            Linked accounts
          </div>
          <div className="tabular mb-1 text-[20px] font-semibold tracking-[-0.025em] text-accent sm:text-[24px]">
            {metrics.linkedAccountCount}
          </div>
          <div className="text-[11.5px] text-ink-muted sm:text-[12px]">
            Accounts assigned to visible nodes
          </div>
        </div>
      </section>

      {/* Categories Table Card */}
      <section className="overflow-hidden rounded-[14px] border border-border-subtle bg-surface shadow-[var(--shadow-xs)]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border-subtle px-4 py-3.5 sm:px-[18px]">
          <div
            className="flex flex-wrap items-center gap-1 rounded-[10px] border border-border-subtle bg-surface-subtle p-[3px]"
            role="tablist"
            aria-label="Filter category hierarchy level"
          >
            {(
              [
                { id: "all", label: "All" },
                { id: "root", label: "Root groups" },
                { id: "sub", label: "Subcategories" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={levelFilter === tab.id}
                className={`h-[30px] rounded-[7px] px-3 text-[12.5px] font-medium transition-all ${
                  levelFilter === tab.id
                    ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
                onClick={() => setLevelFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="flex w-full flex-wrap items-center gap-2.5 md:w-auto">
            <div
              className="inline-flex items-center gap-0.5 rounded-[10px] border border-border-subtle bg-surface-subtle p-[3px]"
              role="group"
              aria-label="View mode"
            >
              <button
                type="button"
                aria-pressed={viewMode === "tree"}
                className={`inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[12px] font-medium transition-colors ${
                  viewMode === "tree"
                    ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
                onClick={() => setViewMode("tree")}
              >
                <FolderTreeIcon size={14} />
                <span>Hierarchy</span>
              </button>
              <button
                type="button"
                aria-pressed={viewMode === "flat"}
                className={`inline-flex h-7 items-center gap-1.5 rounded-[7px] px-2.5 text-[12px] font-medium transition-colors ${
                  viewMode === "flat"
                    ? "bg-surface text-ink-primary shadow-[var(--shadow-xs)]"
                    : "text-ink-secondary hover:text-ink-primary"
                }`}
                onClick={() => setViewMode("flat")}
              >
                <ListIcon size={14} />
                <span>Flat</span>
              </button>
            </div>

            <div className="relative flex-1 md:w-[250px] md:flex-initial">
              <SearchIcon
                size={15}
                className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-ink-muted"
              />
              <input
                type="search"
                className="h-9 w-full rounded-[10px] border border-border-subtle bg-surface-subtle pl-9 pr-8 text-[13px] text-ink-primary transition-[background-color,border-color,box-shadow] placeholder:text-ink-muted/80 focus:border-accent focus:bg-surface focus:shadow-[0_0_0_3px_var(--accent-primary-ring)] focus:outline-none"
                placeholder="Search category or ID…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search categories"
              />
              {trimmedSearch && (
                <button
                  type="button"
                  className="absolute right-2 top-1/2 inline-flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full text-ink-muted hover:bg-surface-hover hover:text-ink-primary"
                  onClick={() => setSearchQuery("")}
                  aria-label="Clear search"
                >
                  <CloseIcon size={13} />
                </button>
              )}
            </div>
          </div>
        </div>

        {error && (
          <div
            className="mx-4 my-4 flex flex-wrap items-center justify-between gap-3 rounded-[10px] border border-danger-border bg-danger-soft px-3.5 py-3 text-[13px] text-danger sm:mx-[18px]"
            role="alert"
          >
            <div className="flex items-center gap-2">
              <AlertCircleIcon size={16} className="shrink-0" />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className={`${btnSecondary} !h-[30px] !px-3 !text-xs`}
              onClick={() => void handleRefresh()}
            >
              Retry loading categories
            </button>
          </div>
        )}

        {loading ? (
          <div className="divide-y divide-border-subtle">
            {Array.from({ length: 5 }).map((_, idx) => (
              <div
                key={idx}
                className="flex items-center justify-between gap-4 px-[18px] py-4"
              >
                <div className="skeleton h-4 w-48" />
                <div className="skeleton h-5 w-24" />
              </div>
            ))}
          </div>
        ) : rows.length === 0 ? (
          <div className="flex flex-col items-center gap-2.5 px-6 py-14 text-center">
            <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-[12px] border border-border-subtle bg-surface-subtle text-ink-muted">
              <TagIcon size={22} />
            </div>
            <h3 className="text-[15px] font-semibold text-ink-primary">
              {isFiltered ? "No matching categories" : "No categories yet"}
            </h3>
            <p className="mb-2 max-w-[360px] text-[13.5px] leading-relaxed text-ink-muted">
              {isFiltered
                ? "Clear your search or switch the hierarchy filter to view more categories."
                : "Create root categories like Assets, Liabilities, or Living Expenses to organize accounts."}
            </p>
            {isFiltered ? (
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
                <span>Create category</span>
              </button>
            )}
          </div>
        ) : (
          <>
            {/* Mobile Card List */}
            <div className="divide-y divide-border-subtle md:hidden">
              {rows.map(({ category, depth, childCount }) => {
                const parent = category.parentId
                  ? categoryById.get(category.parentId)
                  : null;
                const linked = accountsByCategoryId.get(category.id) ?? [];
                const showIndent =
                  viewMode === "tree" &&
                  levelFilter === "all" &&
                  !trimmedSearch &&
                  depth > 0;

                return (
                  <article
                    key={category.id}
                    className="flex flex-col gap-2.5 px-4 py-3.5 transition-colors hover:bg-surface-subtle"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        className="flex min-w-0 flex-1 items-center gap-2 text-left"
                        style={{ paddingLeft: showIndent ? depth * 16 : 0 }}
                        onClick={() => setInspectingCategoryId(category.id)}
                      >
                        {showIndent && (
                          <CornerDownRightIcon
                            size={14}
                            className="shrink-0 text-ink-muted"
                          />
                        )}
                        <span className="truncate text-[14.5px] font-semibold text-ink-primary">
                          {category.name}
                        </span>
                        {childCount > 0 && (
                          <span className="tabular inline-flex h-5 shrink-0 items-center rounded-full bg-surface-hover px-2 text-[11px] font-medium text-ink-secondary">
                            {childCount} sub
                          </span>
                        )}
                      </button>

                      <div className="inline-flex shrink-0 items-center gap-0.5">
                        <button
                          type="button"
                          className={btnIcon}
                          aria-label={`Add subcategory under ${category.name}`}
                          onClick={() => openCreateModal(category.id)}
                        >
                          <PlusIcon size={15} />
                        </button>
                        <button
                          type="button"
                          className={btnIcon}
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
                          aria-label={`Delete ${category.name}`}
                          onClick={() => setDeletingCategory(category)}
                        >
                          <TrashIcon size={15} />
                        </button>
                      </div>
                    </div>

                    <div
                      className="flex flex-wrap items-center gap-1.5"
                      style={{ paddingLeft: showIndent ? depth * 16 : 0 }}
                    >
                      {parent ? (
                        <span className="inline-flex items-center rounded-full border border-accent-border bg-accent-soft px-2.5 py-0.5 text-[11.5px] font-medium text-accent">
                          {parent.name}
                        </span>
                      ) : (
                        <span className="inline-flex items-center rounded-full border border-border-subtle bg-surface-subtle px-2.5 py-0.5 text-[11.5px] font-medium text-ink-secondary">
                          Root group
                        </span>
                      )}
                      {linked.length > 0 && (
                        <span className="tabular text-[12px] text-ink-muted">
                          {linked.length} linked{" "}
                          {linked.length === 1 ? "account" : "accounts"}
                        </span>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>

            {/* Desktop Hierarchy Table */}
            <div className="hidden w-full overflow-x-auto md:block">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className={tableHeadRow}>
                    <th className="whitespace-nowrap px-[18px] py-3">
                      Category
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3">Parent</th>
                    <th className="whitespace-nowrap px-[18px] py-3">
                      Linked accounts
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3">
                      Category ID
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3">
                      Updated
                    </th>
                    <th className="whitespace-nowrap px-[18px] py-3 text-right">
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
                      !trimmedSearch &&
                      depth > 0;

                    return (
                      <tr
                        key={category.id}
                        className="cursor-pointer transition-colors hover:bg-surface-subtle"
                        onClick={() => setInspectingCategoryId(category.id)}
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
                            <span className="text-[14px] font-semibold text-ink-primary">
                              {category.name}
                            </span>
                            {childCount > 0 && (
                              <span
                                className="tabular inline-flex h-5 min-w-[22px] items-center justify-center rounded-full bg-surface-hover px-2 text-[11px] font-medium text-ink-secondary"
                                title={`${childCount} subcategories`}
                              >
                                {childCount} sub
                              </span>
                            )}
                          </div>
                        </td>

                        <td className="px-[18px] py-3.5 align-middle">
                          {parent ? (
                            <span className="inline-flex items-center rounded-full border border-accent-border bg-accent-soft px-2.5 py-0.5 text-[12px] font-medium text-accent">
                              {parent.name}
                            </span>
                          ) : (
                            <span className="inline-flex items-center rounded-full border border-border-subtle bg-surface-subtle px-2.5 py-0.5 text-[12px] font-medium text-ink-secondary">
                              Root group
                            </span>
                          )}
                        </td>

                        <td
                          className="px-[18px] py-3.5 align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {linked.length === 0 ? (
                            <span className="text-[12.5px] text-ink-muted">
                              —
                            </span>
                          ) : (
                            <div className="flex flex-wrap items-center gap-1.5">
                              {linked.slice(0, 2).map((acc) => (
                                <Link
                                  key={acc.id}
                                  href={`/transactions?accountId=${encodeURIComponent(acc.id)}`}
                                  className="inline-flex items-center rounded-[6px] border border-border-subtle bg-surface-subtle px-2 py-0.5 text-[12px] text-ink-secondary transition-colors hover:border-accent hover:text-accent"
                                >
                                  {acc.name}
                                </Link>
                              ))}
                              {linked.length > 2 && (
                                <span className="tabular inline-flex h-5 items-center rounded-full bg-surface-hover px-2 text-[11px] font-medium text-ink-secondary">
                                  +{linked.length - 2}
                                </span>
                              )}
                            </div>
                          )}
                        </td>

                        <td
                          className="px-[18px] py-3.5 align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="mono inline-flex items-center gap-1.5 rounded-[7px] border border-border-subtle bg-surface-subtle px-2.5 py-1 text-[11.5px] text-ink-secondary transition-colors hover:border-border-strong hover:text-ink-primary"
                            onClick={() =>
                              handleCopy(category.id, "Category ID")
                            }
                            title={category.id}
                          >
                            <span>{shortenId(category.id)}</span>
                            <CopyIcon size={12} />
                          </button>
                        </td>

                        <td className="tabular whitespace-nowrap px-[18px] py-3.5 align-middle text-[12.5px] text-ink-muted">
                          {formatDate(category.updatedAt)}
                        </td>

                        <td
                          className="px-[18px] py-3.5 text-right align-middle"
                          onClick={(e) => e.stopPropagation()}
                        >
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
            </div>
          </>
        )}

        <PaginationBar
          pagination={pagination}
          pageSize={pageSize}
          pageSizeOptions={[20, 50, 100]}
          itemLabel="categories"
          filteredCount={rows.length}
          isClientFiltered={isFiltered}
          loading={refreshing}
          onPageChange={setPage}
          onPageSizeChange={(next) => {
            setPageSize(next);
            setPage(1);
          }}
        />
      </section>

      <CategoryFormModal
        open={formOpen}
        category={editingCategory}
        defaultParentId={defaultParentId}
        allCategories={categories}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveCategory}
      />

      <CategoryDetailDrawer
        category={inspectingCategory}
        parentPath={
          inspectingCategory ? getParentPath(inspectingCategory) : null
        }
        subcategories={
          inspectingCategory
            ? (childrenByParentId.get(inspectingCategory.id) ?? [])
            : []
        }
        linkedAccounts={
          inspectingCategory
            ? (accountsByCategoryId.get(inspectingCategory.id) ?? [])
            : []
        }
        onClose={() => setInspectingCategoryId(null)}
        onSelectCategory={(cat) => setInspectingCategoryId(cat.id)}
        onAddSubcategory={(parentId) => openCreateModal(parentId)}
        onEdit={(cat) => {
          setEditingCategory(cat);
          setDefaultParentId(null);
          setFormOpen(true);
        }}
        onDelete={(cat) => setDeletingCategory(cat)}
        onCopy={handleCopy}
      />

      <DeleteCategoryModal
        category={deletingCategory}
        childCount={
          deletingCategory
            ? (childrenByParentId.get(deletingCategory.id)?.length ?? 0)
            : 0
        }
        linkedAccountCount={
          deletingCategory
            ? (accountsByCategoryId.get(deletingCategory.id)?.length ?? 0)
            : 0
        }
        onClose={() => setDeletingCategory(null)}
        onConfirm={handleDeleteCategory}
      />

      <ToastList toasts={toasts} onDismiss={dismissToast} />
    </WorkspaceShell>
  );
}
