"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { accountApi, ApiClientError, categoryApi } from "../../lib/api";
import { formatDate, shortenId } from "../../lib/format";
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
import sharedStyles from "../accounts/accounts.module.css";
import styles from "./categories.module.css";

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
          .catch(() => ({ data: [] as Account[], pagination: DEFAULT_PAGINATION })),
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
          className={sharedStyles.primaryBtn}
          style={{ height: 34, padding: "0 11px", fontSize: 12.5 }}
          onClick={() => openCreateModal(null)}
        >
          <PlusIcon size={14} />
          <span>New</span>
        </button>
      }
    >
      <header className={sharedStyles.pageHeader}>
        <div>
          <h1 className={sharedStyles.pageTitle}>Categories</h1>
          <p className={sharedStyles.pageSubtitle}>
            Structure your chart of accounts with hierarchical root groups and
            subcategories.
          </p>
        </div>

        <div className={sharedStyles.headerActions}>
          <button
            type="button"
            className={sharedStyles.secondaryBtn}
            onClick={() => void loadData()}
            disabled={loading}
          >
            <RefreshIcon size={15} />
            <span>Refresh</span>
          </button>
          <button
            type="button"
            className={sharedStyles.primaryBtn}
            onClick={() => openCreateModal(null)}
          >
            <PlusIcon size={15} />
            <span>New Category</span>
          </button>
        </div>
      </header>

      {/* Summary KPI Row */}
      <section className={sharedStyles.kpiGrid} aria-label="Category summary">
        <div className={sharedStyles.kpiCard}>
          <div className={sharedStyles.kpiLabel}>Total Categories</div>
          <div className={`${sharedStyles.kpiValue} mono`}>{metrics.total}</div>
          <div className={sharedStyles.kpiHint}>Active classification nodes</div>
        </div>

        <div className={sharedStyles.kpiCard}>
          <div className={sharedStyles.kpiLabel}>Root Groups</div>
          <div className={`${sharedStyles.kpiValue} mono`}>
            {metrics.rootCount}
          </div>
          <div className={sharedStyles.kpiHint}>Top-level parent categories</div>
        </div>

        <div className={sharedStyles.kpiCard}>
          <div className={sharedStyles.kpiLabel}>Subcategories</div>
          <div className={`${sharedStyles.kpiValue} mono`}>
            {metrics.subCount}
          </div>
          <div className={sharedStyles.kpiHint}>Nested child groups</div>
        </div>

        <div className={sharedStyles.kpiCard}>
          <div className={sharedStyles.kpiLabel}>Linked Accounts</div>
          <div
            className={`${sharedStyles.kpiValue} ${sharedStyles.kpiValuePositive} mono`}
          >
            {metrics.linkedAccountCount}
          </div>
          <div className={sharedStyles.kpiHint}>
            Accounts assigned to categories
          </div>
        </div>
      </section>

      {/* Categories Table Card */}
      <section className={sharedStyles.card}>
        <div className={sharedStyles.toolbar}>
          <div
            className={sharedStyles.filterTabs}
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
                className={`${sharedStyles.filterTab} ${
                  levelFilter === tab.id ? sharedStyles.filterTabActive : ""
                }`}
                onClick={() => setLevelFilter(tab.id)}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className={styles.toolbarRight}>
            <div className={styles.viewToggle} role="group" aria-label="View mode">
              <button
                type="button"
                className={`${styles.viewBtn} ${
                  viewMode === "tree" ? styles.viewBtnActive : ""
                }`}
                onClick={() => setViewMode("tree")}
              >
                <FolderTreeIcon size={14} />
                <span>Hierarchy</span>
              </button>
              <button
                type="button"
                className={`${styles.viewBtn} ${
                  viewMode === "flat" ? styles.viewBtnActive : ""
                }`}
                onClick={() => setViewMode("flat")}
              >
                <ListIcon size={14} />
                <span>Flat</span>
              </button>
            </div>

            <div className={sharedStyles.searchWrap}>
              <SearchIcon size={15} className={sharedStyles.searchIcon} />
              <input
                type="search"
                className={sharedStyles.searchInput}
                placeholder="Search category or ID…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                aria-label="Search categories"
              />
            </div>
          </div>
        </div>

        {error && (
          <div className={sharedStyles.errorBox} role="alert">
            <div className={sharedStyles.errorBoxLeft}>
              <AlertCircleIcon size={16} />
              <span>{error}</span>
            </div>
            <button
              type="button"
              className={sharedStyles.secondaryBtn}
              style={{ height: 30, fontSize: 12 }}
              onClick={() => void loadData()}
            >
              Retry
            </button>
          </div>
        )}

        <div className={sharedStyles.tableScroll}>
          {loading ? (
            <table className={sharedStyles.table}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Parent</th>
                  <th>Linked Accounts</th>
                  <th>Category ID</th>
                  <th>Updated</th>
                  <th className={sharedStyles.alignRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <tr key={idx}>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 15, width: 170 }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 22, width: 96, borderRadius: 99 }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 22, width: 130 }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 22, width: 112 }}
                      />
                    </td>
                    <td>
                      <div
                        className="skeleton"
                        style={{ height: 13, width: 82 }}
                      />
                    </td>
                    <td className={sharedStyles.alignRight}>
                      <div
                        className="skeleton"
                        style={{ height: 24, width: 88, marginLeft: "auto" }}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : rows.length === 0 ? (
            <div className={sharedStyles.emptyState}>
              <div className={sharedStyles.emptyIcon}>
                <TagIcon size={22} />
              </div>
              <h3 className={sharedStyles.emptyTitle}>
                {searchQuery || levelFilter !== "all"
                  ? "No matching categories"
                  : "No categories yet"}
              </h3>
              <p className={sharedStyles.emptyDesc}>
                {searchQuery || levelFilter !== "all"
                  ? "Try clearing your search or switching the hierarchy filter."
                  : "Create root categories like Assets, Liabilities, or Living Expenses to organize your accounts."}
              </p>
              {searchQuery || levelFilter !== "all" ? (
                <button
                  type="button"
                  className={sharedStyles.secondaryBtn}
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
                  className={sharedStyles.primaryBtn}
                  onClick={() => openCreateModal(null)}
                >
                  <PlusIcon size={15} />
                  <span>Create Category</span>
                </button>
              )}
            </div>
          ) : (
            <table className={sharedStyles.table}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Parent</th>
                  <th>Linked Accounts</th>
                  <th>Category ID</th>
                  <th>Updated</th>
                  <th className={sharedStyles.alignRight}>Actions</th>
                </tr>
              </thead>
              <tbody>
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
                    <tr key={category.id} className={sharedStyles.tableRow}>
                      <td>
                        <div
                          className={styles.categoryNameCell}
                          style={{
                            paddingLeft: showIndent ? depth * 22 : 0,
                          }}
                        >
                          {showIndent && (
                            <CornerDownRightIcon
                              size={14}
                              className={styles.treeBranchIcon}
                            />
                          )}
                          <span className={sharedStyles.accountName}>
                            {category.name}
                          </span>
                          {childCount > 0 && (
                            <span
                              className={`${styles.countPill} tabular`}
                              title={`${childCount} subcategories`}
                            >
                              {childCount} sub
                            </span>
                          )}
                        </div>
                      </td>

                      <td>
                        {parent ? (
                          <span className={styles.parentPill}>
                            {parent.name}
                          </span>
                        ) : (
                          <span className={styles.rootBadge}>Root group</span>
                        )}
                      </td>

                      <td>
                        {linked.length === 0 ? (
                          <span className={sharedStyles.dateCell}>—</span>
                        ) : (
                          <div className={styles.linkedAccountsWrap}>
                            {linked.slice(0, 2).map((acc) => (
                              <span key={acc.id} className={styles.accountChip}>
                                {acc.name}
                              </span>
                            ))}
                            {linked.length > 2 && (
                              <span className={`${styles.countPill} tabular`}>
                                +{linked.length - 2}
                              </span>
                            )}
                          </div>
                        )}
                      </td>

                      <td>
                        <button
                          type="button"
                          className={`${sharedStyles.idPill} mono`}
                          onClick={() => handleCopy(category.id, "Category ID")}
                          title={category.id}
                        >
                          <span>{shortenId(category.id)}</span>
                          <CopyIcon size={12} />
                        </button>
                      </td>

                      <td className={`${sharedStyles.dateCell} tabular`}>
                        {formatDate(category.updatedAt)}
                      </td>

                      <td className={sharedStyles.alignRight}>
                        <div className={sharedStyles.rowActions}>
                          <button
                            type="button"
                            className={sharedStyles.iconBtn}
                            title={`Add subcategory under ${category.name}`}
                            aria-label={`Add subcategory under ${category.name}`}
                            onClick={() => openCreateModal(category.id)}
                          >
                            <PlusIcon size={15} />
                          </button>
                          <button
                            type="button"
                            className={sharedStyles.iconBtn}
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
                            className={`${sharedStyles.iconBtn} ${sharedStyles.iconBtnDanger}`}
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
        <div className={sharedStyles.paginationBar}>
          <span className="tabular">
            Showing{" "}
            <strong>
              {startItem}–{endItem}
            </strong>{" "}
            of <strong>{pagination.total}</strong> categories
          </span>

          <div className={sharedStyles.paginationControls}>
            <label
              style={{ display: "inline-flex", alignItems: "center", gap: 6 }}
            >
              <span>Rows</span>
              <select
                className={sharedStyles.pageSizeSelect}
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

            <div className={sharedStyles.pageBtnGroup}>
              <button
                type="button"
                className={sharedStyles.pageBtn}
                disabled={pagination.page <= 1 || loading}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                aria-label="Previous page"
              >
                <ChevronLeftIcon size={15} />
              </button>
              <button
                type="button"
                className={sharedStyles.pageBtn}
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
          className={sharedStyles.toastStack}
          role="status"
          aria-live="polite"
        >
          {toasts.map((toast) => (
            <div
              key={toast.id}
              className={`${sharedStyles.toast} ${
                toast.tone === "error" ? sharedStyles.toastError : ""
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
