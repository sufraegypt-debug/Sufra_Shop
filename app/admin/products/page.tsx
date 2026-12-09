"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  BottomSheet,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
  TableSkeleton,
  resolveOrderTone,
} from "../_components/AdminPrimitives";
import TypedDeleteModal from "../_components/TypedDeleteModal";
import {
  formatCairoDate,
  formatEgpFromPiasters,
  formatNumberLatin,
  optimizeCloudinaryImage,
} from "@/lib/admin/format";
import { canManageCatalogue } from "@/lib/admin/roles";
import {
  Package,
  Plus,
  Search,
  MoreVertical,
  Archive,
  Trash2,
  Power,
  RotateCcw,
  ExternalLink,
  X,
  ArrowUpDown,
} from "lucide-react";

interface CategoryOption {
  id: string;
  name: string;
  nameAr: string | null;
}

interface ProductRow {
  id: string;
  sku: string | null;
  name: string;
  nameEn: string;
  nameAr: string | null;
  slug: string;
  category: CategoryOption | null;
  imageUrl: string | null;
  basePricePiasters: number;
  minPricePiasters: number;
  maxPricePiasters: number;
  marginPercent: number | null;
  lowMarginWarning: boolean;
  belowCostBlocked: boolean;
  missingArabic: boolean;
  hasImage: boolean;
  stockState: "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK";
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "DELETED";
  visibility: "VISIBLE" | "HIDDEN";
  ordersCount: number;
  updatedAt: string;
  updatedBy: { id: string; fullName: string } | null;
}

function AdminProductsInner() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageCatalogue(user.role);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [products, setProducts] = useState<ProductRow[]>([]);
  const [categories, setCategories] = useState<CategoryOption[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    inactive: 0,
    archived: 0,
    missingArabic: 0,
    missingImage: 0,
    lowMargin: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    totalPages: 1,
    totalCount: 0,
  });

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "ALL");
  const [categoryId, setCategoryId] = useState(searchParams.get("categoryId") || "");
  const [missingArabic, setMissingArabic] = useState(searchParams.get("missingArabic") === "true");
  const [missingImage, setMissingImage] = useState(searchParams.get("missingImage") === "true");
  const [lowMargin, setLowMargin] = useState(searchParams.get("lowMargin") === "true");
  const [sortBy, setSortBy] = useState(searchParams.get("sortBy") || "createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">(
    (searchParams.get("sortDir") as "asc" | "desc") || "desc"
  );

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Create Product Modal
  const [createOpen, setCreateOpen] = useState(false);
  const [creating, setCreating] = useState(false);
  const [newForm, setNewForm] = useState({
    nameEn: "",
    nameAr: "",
    categoryId: "",
    basePrice: "100",
    costPerUnitEgp: "50",
    packagingCostEgp: "5",
    shortDescEn: "",
    shortDescAr: "",
  });

  // Row Actions & Delete Guards
  const [actionSheetRow, setActionSheetRow] = useState<ProductRow | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ProductRow | null>(null);
  const [bulkDeleteOpen, setBulkDeleteOpen] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const updateUrl = useCallback(
    (overrides: Partial<Record<string, string | boolean | number>>) => {
      const p = new URLSearchParams();
      const s = (overrides.search as string | undefined) ?? search;
      const st = (overrides.status as string | undefined) ?? statusFilter;
      const cat = (overrides.categoryId as string | undefined) ?? categoryId;
      const ma = (overrides.missingArabic as boolean | undefined) ?? missingArabic;
      const mi = (overrides.missingImage as boolean | undefined) ?? missingImage;
      const lm = (overrides.lowMargin as boolean | undefined) ?? lowMargin;
      const sb = (overrides.sortBy as string | undefined) ?? sortBy;
      const sd = (overrides.sortDir as string | undefined) ?? sortDir;
      const pg = (overrides.page as number | undefined) ?? 1;

      if (s.trim()) p.set("search", s.trim());
      if (st !== "ALL") p.set("status", st);
      if (cat) p.set("categoryId", cat);
      if (ma) p.set("missingArabic", "true");
      if (mi) p.set("missingImage", "true");
      if (lm) p.set("lowMargin", "true");
      if (sb !== "createdAt") p.set("sortBy", sb);
      if (sd !== "desc") p.set("sortDir", sd);
      if (pg > 1) p.set("page", String(pg));

      const qs = p.toString();
      router.replace(qs ? `/admin/products?${qs}` : "/admin/products", { scroll: false });
    },
    [search, statusFilter, categoryId, missingArabic, missingImage, lowMargin, sortBy, sortDir, router]
  );

  const fetchProducts = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "25",
          sortBy,
          sortDir,
        });
        if (search.trim()) params.set("search", search.trim());
        if (statusFilter !== "ALL") params.set("status", statusFilter);
        if (categoryId) params.set("categoryId", categoryId);
        if (missingArabic) params.set("missingArabic", "true");
        if (missingImage) params.set("missingImage", "true");
        if (lowMargin) params.set("lowMargin", "true");

        const res = await fetch(`/api/v1/admin/products?${params.toString()}`);
        const json = await res.json();
        if (json.success) {
          setProducts(json.data);
          if (json.summary) setSummary(json.summary);
          setPagination(json.pagination);
        } else {
          setError(json.message || t.common.loadError);
        }
      } catch {
        setError(t.common.loadError);
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, categoryId, missingArabic, missingImage, lowMargin, sortBy, sortDir, t.common.loadError]
  );

  useEffect(() => {
    fetch("/api/v1/admin/categories")
      .then((r) => r.json())
      .then((j) => {
        if (j.success && Array.isArray(j.data)) {
          setCategories(j.data);
          setNewForm((prev) => ({
            ...prev,
            categoryId: prev.categoryId || j.data[0]?.id || "",
          }));
        }
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    let active = true;
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    queueMicrotask(() => {
      if (active) void fetchProducts(page);
    });
    return () => {
      active = false;
    };
  }, [fetchProducts, searchParams]);

  const toggleSort = (col: string) => {
    const nextDir: "asc" | "desc" = sortBy === col && sortDir === "desc" ? "asc" : "desc";
    setSortBy(col);
    setSortDir(nextDir);
    updateUrl({ sortBy: col, sortDir: nextDir, page: 1 });
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newForm.nameEn.trim() || !newForm.categoryId) return;
    setCreating(true);
    try {
      const res = await fetch("/api/v1/admin/products", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newForm.nameEn.trim(),
          nameEn: newForm.nameEn.trim(),
          nameAr: newForm.nameAr.trim() || null,
          categoryId: newForm.categoryId,
          basePrice: Math.max(0, Number(newForm.basePrice) || 0),
          costPerUnitEgp: Math.max(0, Number(newForm.costPerUnitEgp) || 0),
          packagingCostEgp: Math.max(0, Number(newForm.packagingCostEgp) || 0),
          shortDescription: newForm.shortDescEn.trim() || undefined,
          shortDescAr: newForm.shortDescAr.trim() || null,
        }),
      });
      const json = await res.json();
      if (json.success && json.data?.id) {
        pushToast({ variant: "success", title: isRtl ? "تم إنشاء المنتج" : "Product created" });
        setCreateOpen(false);
        router.push(`/admin/products/${json.data.id}`);
      } else {
        pushToast({ variant: "error", title: json.message || "Error" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setCreating(false);
    }
  };

  const runBulk = async (
    action: "ACTIVATE" | "DEACTIVATE" | "ARCHIVE" | "RESTORE" | "HARD_DELETE",
    ids: string[],
    typedConfirmation?: string
  ) => {
    setMutating(true);
    setDeleteError(null);
    try {
      const res = await fetch("/api/v1/admin/products/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ productIds: ids, action, typedConfirmation }),
      });
      const json = await res.json();
      if (json.success) {
        setSelectedIds([]);
        setBulkDeleteOpen(false);
        pushToast({ variant: "success", title: isRtl ? "تم تنفيذ الإجراء" : "Action completed" });
        await fetchProducts(pagination.page);
      } else {
        setDeleteError(json.message);
        pushToast({ variant: "error", title: json.message || "Error" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setMutating(false);
    }
  };

  const quickStatus = async (p: ProductRow, nextStatus: "ACTIVE" | "INACTIVE" | "ARCHIVED") => {
    try {
      const res = await fetch(`/api/v1/admin/products/${p.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم تحديث الحالة" : "Status updated" });
        await fetchProducts(pagination.page);
      } else {
        pushToast({ variant: "error", title: json.message || "Error" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    }
  };

  const handleHardDeleteSingle = async (typed: string, password: string) => {
    if (!deleteTarget) return;
    setMutating(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/v1/admin/products/${deleteTarget.id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({ typedConfirmation: typed }),
      });
      const json = await res.json();
      if (json.success) {
        setDeleteTarget(null);
        pushToast({ variant: "success", title: isRtl ? "تم الحذف النهائي" : "Product deleted" });
        await fetchProducts(pagination.page);
      } else {
        setDeleteError(json.message || "Failed to delete");
      }
    } catch {
      setDeleteError(t.common.loadError);
    } finally {
      setMutating(false);
    }
  };

  const toggleAllVisible = () => {
    if (selectedIds.length === products.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(products.map((p) => p.id));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.products}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "إدارة المنتجات، التسعير، هوامش الربح، الصور، والمكونات."
              : "Manage catalogue products, min-max prices, margins, images, and stock state."}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              const next = statusFilter === "ARCHIVED" ? "ALL" : "ARCHIVED";
              setStatusFilter(next);
              updateUrl({ status: next, page: 1 });
            }}
            className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[10px] border text-sm font-semibold min-h-[44px] ${
              statusFilter === "ARCHIVED"
                ? "bg-[#111111] text-white border-[#111111]"
                : "bg-white text-[#111111] border-[#E8E8E8] hover:bg-[#FAFAFA]"
            }`}
          >
            <Archive size={16} strokeWidth={1.75} />
            <span>
              {isRtl ? `المؤرشفات (${summary.archived})` : `Trash / Archived (${summary.archived})`}
            </span>
          </button>

          {canEdit && (
            <button
              type="button"
              onClick={() => setCreateOpen(true)}
              className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] min-h-[44px]"
            >
              <Plus size={16} strokeWidth={1.75} />
              <span>{isRtl ? "منتج جديد" : "New Product"}</span>
            </button>
          )}
        </div>
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "الكل" : "Total", value: formatNumberLatin(summary.total, 0) },
          { label: t.statuses.ACTIVE, value: formatNumberLatin(summary.active, 0) },
          {
            label: isRtl ? "ينقصها العربي" : "Missing Arabic",
            value: formatNumberLatin(summary.missingArabic, 0),
            highlight: summary.missingArabic > 0,
          },
          {
            label: isRtl ? "هامش منخفض" : "Low Margin (<20%)",
            value: formatNumberLatin(summary.lowMargin, 0),
            highlight: summary.lowMargin > 0,
          },
        ]}
      />

      {/* Filter Bar */}
      <AdminCard className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative flex items-center">
            <Search size={16} strokeWidth={1.75} className="absolute start-3 text-[#6B6B6B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                updateUrl({ search: e.target.value, page: 1 });
              }}
              placeholder={isRtl ? "ابحث بالاسم أو SKU..." : "Search name, Arabic name, SKU..."}
              className="w-full h-10 ps-9 pe-3 border border-[#E8E8E8] rounded-[10px] text-sm"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={categoryId}
              onChange={(e) => {
                setCategoryId(e.target.value);
                updateUrl({ categoryId: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
            >
              <option value="">{isRtl ? "كل الأقسام" : "All categories"}</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {isRtl && c.nameAr ? c.nameAr : c.name}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                updateUrl({ status: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
            >
              <option value="ALL">{t.common.all}</option>
              <option value="ACTIVE">{t.statuses.ACTIVE}</option>
              <option value="INACTIVE">{t.statuses.INACTIVE}</option>
              <option value="ARCHIVED">{t.statuses.ARCHIVED}</option>
            </select>
          </div>

          <div className="md:col-span-3 flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                const next = !missingArabic;
                setMissingArabic(next);
                updateUrl({ missingArabic: next, page: 1 });
              }}
              className={`px-3 h-10 rounded-[10px] border text-xs font-semibold ${
                missingArabic
                  ? "border-[#ED1C24] bg-[#ED1C24]/10 text-[#ED1C24]"
                  : "border-[#E8E8E8] bg-white text-[#6B6B6B]"
              }`}
            >
              {isRtl ? "ناقص عربي" : "No AR"}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !missingImage;
                setMissingImage(next);
                updateUrl({ missingImage: next, page: 1 });
              }}
              className={`px-3 h-10 rounded-[10px] border text-xs font-semibold ${
                missingImage
                  ? "border-[#ED1C24] bg-[#ED1C24]/10 text-[#ED1C24]"
                  : "border-[#E8E8E8] bg-white text-[#6B6B6B]"
              }`}
            >
              {isRtl ? "بدون صورة" : "No Image"}
            </button>
            <button
              type="button"
              onClick={() => {
                const next = !lowMargin;
                setLowMargin(next);
                updateUrl({ lowMargin: next, page: 1 });
              }}
              className={`px-3 h-10 rounded-[10px] border text-xs font-semibold ${
                lowMargin
                  ? "border-[#ED1C24] bg-[#ED1C24]/10 text-[#ED1C24]"
                  : "border-[#E8E8E8] bg-white text-[#6B6B6B]"
              }`}
            >
              {isRtl ? "هامش <20%" : "Low Margin"}
            </button>
          </div>
        </div>

        {/* Bulk Action Bar */}
        {canEdit && selectedIds.length > 0 && (
          <div className="pt-3 border-t border-[#E8E8E8] flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-bold text-[#111111]">
              {isRtl
                ? `تم تحديد ${selectedIds.length} منتج`
                : `${selectedIds.length} product(s) selected`}
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={mutating}
                onClick={() => runBulk("ACTIVATE", selectedIds)}
                className="px-3 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white text-xs font-semibold"
              >
                {t.common.activate}
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => runBulk("DEACTIVATE", selectedIds)}
                className="px-3 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white text-xs font-semibold"
              >
                {t.common.deactivate}
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => runBulk("ARCHIVE", selectedIds)}
                className="px-3 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white text-xs font-semibold"
              >
                {t.common.archive}
              </button>
              <button
                type="button"
                disabled={mutating}
                onClick={() => setBulkDeleteOpen(true)}
                className="px-3 py-1.5 rounded-[8px] border border-[#ED1C24] text-[#ED1C24] bg-white text-xs font-semibold"
              >
                {t.common.delete}
              </button>
            </div>
          </div>
        )}
      </AdminCard>

      {loading ? (
        <TableSkeleton rows={6} cols={8} />
      ) : error ? (
        <ErrorState
          message={error}
          retryLabel={t.common.retry}
          onRetry={() => fetchProducts(pagination.page)}
        />
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package size={20} strokeWidth={1.75} />}
          title={t.common.noData}
          actionLabel={canEdit ? (isRtl ? "إنشاء منتج" : "Create Product") : undefined}
          onAction={canEdit ? () => setCreateOpen(true) : undefined}
        />
      ) : (
        <>
          {/* Desktop Table */}
          <AdminCard noPadding className="hidden lg:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                    <th className="px-4 py-3 text-start w-10">
                      <input
                        type="checkbox"
                        checked={products.length > 0 && selectedIds.length === products.length}
                        onChange={toggleAllVisible}
                        aria-label="Select all"
                      />
                    </th>
                    <th className="px-4 py-3 text-start">{isRtl ? "المنتج" : "Product"}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "القسم" : "Category"}</th>
                    <th className="px-4 py-3 text-start">
                      <button
                        type="button"
                        onClick={() => toggleSort("basePrice")}
                        className="inline-flex items-center gap-1 font-bold uppercase"
                      >
                        <span>{isRtl ? "الأساسي" : "Base"}</span>
                        <ArrowUpDown size={12} strokeWidth={1.75} />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-start">{isRtl ? "نطاق السعر" : "Min–Max Range"}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "الهامش" : "Margin"}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "المخزون" : "Stock"}</th>
                    <th className="px-4 py-3 text-start">{t.common.status}</th>
                    <th className="px-4 py-3 text-start">
                      <button
                        type="button"
                        onClick={() => toggleSort("updatedAt")}
                        className="inline-flex items-center gap-1 font-bold uppercase"
                      >
                        <span>{t.common.updatedAt}</span>
                        <ArrowUpDown size={12} strokeWidth={1.75} />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-end">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E8] text-[13px]">
                  {products.map((p) => (
                    <tr key={p.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={selectedIds.includes(p.id)}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(p.id)
                                ? prev.filter((x) => x !== p.id)
                                : [...prev, p.id]
                            )
                          }
                          aria-label={`Select ${p.nameEn}`}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 group">
                          <div className="w-12 h-9 rounded-[8px] bg-[#FAFAFA] border border-[#E8E8E8] overflow-hidden shrink-0 flex items-center justify-center">
                            {p.imageUrl ? (
                              <Image
                                src={optimizeCloudinaryImage(p.imageUrl, 200)}
                                alt={p.nameAr || p.nameEn}
                                width={48}
                                height={36}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Package size={16} strokeWidth={1.75} className="text-[#6B6B6B]" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#111111] group-hover:text-[#ED1C24] truncate">
                                {p.nameAr || p.nameEn}
                              </span>
                              {p.missingArabic && (
                                <StatusChip label={t.statuses.NEEDS_ARABIC} tone="lowStock" />
                              )}
                            </div>
                            <p className="text-xs text-[#6B6B6B] truncate">
                              {p.nameEn} {p.sku ? `· ${p.sku}` : ""}
                            </p>
                          </div>
                        </Link>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#6B6B6B]">
                        {p.category ? (isRtl && p.category.nameAr ? p.category.nameAr : p.category.name) : "—"}
                      </td>
                      <td className="px-4 py-3.5 font-bold tabular-nums text-[#111111] whitespace-nowrap">
                        {formatEgpFromPiasters(p.basePricePiasters, locale)}
                      </td>
                      <td className="px-4 py-3.5 text-xs font-semibold tabular-nums text-[#111111] whitespace-nowrap">
                        {p.minPricePiasters === p.maxPricePiasters
                          ? formatEgpFromPiasters(p.minPricePiasters, locale)
                          : `${formatEgpFromPiasters(p.minPricePiasters, locale)} – ${formatEgpFromPiasters(
                              p.maxPricePiasters,
                              locale
                            )}`}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        {p.marginPercent === null ? (
                          <span className="text-xs text-[#6B6B6B]">—</span>
                        ) : (
                          <div className="flex items-center gap-1.5">
                            <span dir="ltr" className="font-bold tabular-nums">
                              {p.marginPercent}%
                            </span>
                            {p.belowCostBlocked ? (
                              <StatusChip label={isRtl ? "خسارة" : "BELOW COST"} tone="failed" />
                            ) : p.lowMarginWarning ? (
                              <StatusChip label="<20%" tone="lowStock" />
                            ) : null}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusChip
                          label={
                            p.stockState === "OUT_OF_STOCK"
                              ? t.statuses.OUT_OF_STOCK
                              : p.stockState === "LOW_STOCK"
                              ? t.statuses.LOW_STOCK
                              : isRtl
                              ? "متوفر"
                              : "OK"
                          }
                          tone={
                            p.stockState === "OUT_OF_STOCK"
                              ? "failed"
                              : p.stockState === "LOW_STOCK"
                              ? "lowStock"
                              : "neutral"
                          }
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <StatusChip
                          label={(t.statuses as Record<string, string>)[p.status] || p.status}
                          tone={resolveOrderTone(p.status)}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#6B6B6B] whitespace-nowrap">
                        <div>{formatCairoDate(p.updatedAt, locale)}</div>
                        <div className="text-[11px] truncate max-w-[120px]">
                          {p.updatedBy?.fullName || "—"}
                        </div>
                      </td>
                      <td className="px-4 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            href={`/admin/products/${p.id}`}
                            className="px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                          >
                            {t.common.edit}
                          </Link>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => setActionSheetRow(p)}
                              aria-label={t.common.actions}
                              className="p-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA]"
                            >
                              <MoreVertical size={15} strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>

          {/* Mobile Stacked Cards */}
          <div className="lg:hidden space-y-3">
            {products.map((p) => (
              <AdminCard key={p.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <Link href={`/admin/products/${p.id}`} className="flex items-center gap-3 min-w-0">
                    <div className="w-12 h-10 rounded-[8px] bg-[#FAFAFA] border border-[#E8E8E8] overflow-hidden shrink-0 flex items-center justify-center">
                      {p.imageUrl ? (
                        <Image
                          src={optimizeCloudinaryImage(p.imageUrl, 200)}
                          alt={p.nameAr || p.nameEn}
                          width={48}
                          height={40}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <Package size={16} strokeWidth={1.75} className="text-[#6B6B6B]" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#111111] truncate">
                        {p.nameAr || p.nameEn}
                      </p>
                      <p className="text-xs text-[#6B6B6B] truncate">{p.nameEn}</p>
                    </div>
                  </Link>
                  <button
                    type="button"
                    onClick={() => setActionSheetRow(p)}
                    aria-label={t.common.actions}
                    className="w-11 h-11 rounded-[10px] border border-[#E8E8E8] flex items-center justify-center shrink-0"
                  >
                    <MoreVertical size={18} strokeWidth={1.75} />
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8E8E8] text-xs">
                  <span className="font-bold tabular-nums text-[#111111]">
                    {formatEgpFromPiasters(p.basePricePiasters, locale)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {p.missingArabic && <StatusChip label={t.statuses.NEEDS_ARABIC} tone="lowStock" />}
                    <StatusChip
                      label={(t.statuses as Record<string, string>)[p.status] || p.status}
                      tone={resolveOrderTone(p.status)}
                    />
                  </div>
                </div>
              </AdminCard>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#6B6B6B]">
                {t.common.pageOf
                  .replace("{page}", String(pagination.page))
                  .replace("{total}", String(pagination.totalPages))}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => updateUrl({ page: pagination.page - 1 })}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40 min-h-[40px]"
                >
                  {t.common.previous}
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => updateUrl({ page: pagination.page + 1 })}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40 min-h-[40px]"
                >
                  {t.common.next}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Row Action Bottom Sheet (3-tap deactivate on mobile + Archive + Delete) */}
      <BottomSheet
        isOpen={Boolean(actionSheetRow)}
        onClose={() => setActionSheetRow(null)}
        title={actionSheetRow?.nameAr || actionSheetRow?.nameEn || ""}
      >
        {actionSheetRow && (
          <div className="space-y-2">
            <Link
              href={`/admin/products/${actionSheetRow.id}`}
              onClick={() => setActionSheetRow(null)}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border border-[#E8E8E8] text-sm font-semibold min-h-[44px]"
            >
              <ExternalLink size={16} strokeWidth={1.75} />
              <span>{t.common.edit}</span>
            </Link>

            {canEdit && actionSheetRow.status === "ACTIVE" && (
              <button
                type="button"
                onClick={async () => {
                  const row = actionSheetRow;
                  setActionSheetRow(null);
                  await quickStatus(row, "INACTIVE");
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border border-[#E8E8E8] text-sm font-semibold min-h-[44px]"
              >
                <Power size={16} strokeWidth={1.75} />
                <span>{t.common.deactivate}</span>
              </button>
            )}

            {canEdit && actionSheetRow.status !== "ACTIVE" && (
              <button
                type="button"
                onClick={async () => {
                  const row = actionSheetRow;
                  setActionSheetRow(null);
                  await quickStatus(row, "ACTIVE");
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border border-[#E8E8E8] text-sm font-semibold min-h-[44px]"
              >
                <RotateCcw size={16} strokeWidth={1.75} />
                <span>{actionSheetRow.status === "ARCHIVED" ? t.common.restore : t.common.activate}</span>
              </button>
            )}

            {canEdit && actionSheetRow.status !== "ARCHIVED" && (
              <button
                type="button"
                onClick={async () => {
                  const row = actionSheetRow;
                  setActionSheetRow(null);
                  await quickStatus(row, "ARCHIVED");
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border border-[#E8E8E8] text-sm font-semibold min-h-[44px]"
              >
                <Archive size={16} strokeWidth={1.75} />
                <span>{t.common.archive}</span>
              </button>
            )}

            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const row = actionSheetRow;
                  setActionSheetRow(null);
                  setDeleteError(null);
                  setDeleteTarget(row);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border border-[#ED1C24] text-[#ED1C24] text-sm font-semibold min-h-[44px]"
              >
                <Trash2 size={16} strokeWidth={1.75} />
                <span>{t.common.delete}</span>
              </button>
            )}
          </div>
        )}
      </BottomSheet>

      {/* Create Product Modal */}
      {createOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold text-[#111111]">
                {isRtl ? "إنشاء منتج جديد" : "Create New Product"}
              </h3>
              <button
                type="button"
                onClick={() => setCreateOpen(false)}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B6B6B]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleCreateProduct} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Product Name (EN) *
                  </label>
                  <input
                    type="text"
                    required
                    value={newForm.nameEn}
                    onChange={(e) => setNewForm({ ...newForm, nameEn: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    اسم المنتج بالعربية (AR)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={newForm.nameAr}
                    onChange={(e) => setNewForm({ ...newForm, nameAr: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "القسم *" : "Category *"}
                  </label>
                  <select
                    required
                    value={newForm.categoryId}
                    onChange={(e) => setNewForm({ ...newForm, categoryId: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {isRtl && c.nameAr ? c.nameAr : c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "السعر الأساسي (ج.م) *" : "Base Price (EGP) *"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    required
                    value={newForm.basePrice}
                    onChange={(e) => setNewForm({ ...newForm, basePrice: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "تكلفة الوحدة (ج.م)" : "Internal Cost / Unit (EGP)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    value={newForm.costPerUnitEgp}
                    onChange={(e) => setNewForm({ ...newForm, costPerUnitEgp: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "تكلفة التغليف (ج.م)" : "Packaging Cost (EGP)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    value={newForm.packagingCostEgp}
                    onChange={(e) => setNewForm({ ...newForm, packagingCostEgp: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E8E8E8]">
                <button
                  type="button"
                  onClick={() => setCreateOpen(false)}
                  className="px-4 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={creating}
                  className="px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-sm font-semibold disabled:opacity-50"
                >
                  {creating ? t.common.saving : isRtl ? "إنشاء وتعديل التفاصيل" : "Create & Open Editor"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Typed Single Hard-Delete Guard */}
      {deleteTarget && (
        <TypedDeleteModal
          isOpen={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          locale={locale}
          entityName={deleteTarget.name}
          entityTypeLabel={isRtl ? "المنتج" : "Product"}
          expectedConfirmation={deleteTarget.name}
          blocked={deleteTarget.ordersCount > 0}
          blockedReasonEn={`Appears in ${deleteTarget.ordersCount} order${
            deleteTarget.ordersCount === 1 ? "" : "s"
          }`}
          blockedReasonAr={`بيظهر في ${deleteTarget.ordersCount} أوردر`}
          removedItemsSummary={[
            `${isRtl ? "المنتج:" : "Product:"} ${deleteTarget.name}`,
            isRtl ? "جميع صور المنتج في المعرض" : "All product gallery images & Cloudinary assets",
            isRtl ? "جميع روابط المكونات بالمنتج" : "All product-ingredient links",
          ]}
          loading={mutating}
          error={deleteError}
          onArchive={async () => {
            await quickStatus(deleteTarget, "ARCHIVED");
            setDeleteTarget(null);
          }}
          onHardDelete={handleHardDeleteSingle}
        />
      )}

      {/* Typed Bulk Hard-Delete Modal */}
      {bulkDeleteOpen && (
        <TypedDeleteModal
          isOpen={bulkDeleteOpen}
          onClose={() => setBulkDeleteOpen(false)}
          locale={locale}
          entityName={`DELETE ${selectedIds.length}`}
          entityTypeLabel={isRtl ? "المنتجات المحددة" : "Selected Products"}
          expectedConfirmation={`DELETE ${selectedIds.length}`}
          removedItemsSummary={[
            isRtl
              ? `سيتم فحص وحذف ${selectedIds.length} منتجات غير مرتبطة بأي طلبات.`
              : `Up to ${selectedIds.length} unreferenced products and their images/links.`,
          ]}
          loading={mutating}
          error={deleteError}
          onHardDelete={async (typed) => {
            await runBulk("HARD_DELETE", selectedIds, typed);
          }}
        />
      )}
    </div>
  );
}

export default function AdminProductsPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={8} />}>
      <AdminProductsInner />
    </Suspense>
  );
}
