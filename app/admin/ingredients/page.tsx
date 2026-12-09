"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  BottomSheet,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
  TableSkeleton,
} from "../_components/AdminPrimitives";
import TypedDeleteModal from "../_components/TypedDeleteModal";
import EntityHistoryPanel from "../_components/EntityHistoryPanel";
import {
  formatCairoDateTime,
  formatEgpFromPiasters,
  formatNumberLatin,
  optimizeCloudinaryImage,
} from "@/lib/admin/format";
import { canManageCatalogue } from "@/lib/admin/roles";
import {
  Plus,
  Search,
  Wheat,
  SlidersHorizontal,
  Edit3,
  History,
  Trash2,
  MoreVertical,
  Upload,
  X,
  ArrowUpDown,
} from "lucide-react";

interface IngredientRow {
  id: string;
  name: string;
  nameEn: string;
  nameAr: string | null;
  description: string | null;
  unit: string;
  unitLabelEn: string;
  unitLabelAr: string | null;
  unitPricePiasters: number;
  unitPriceEgp: number;
  stockQuantity: number;
  lowStockThreshold: number;
  shelfLifeDays: number;
  imageUrl: string | null;
  isActive: boolean;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "DELETED";
  isOutOfStock: boolean;
  isLowStock: boolean;
  missingArabic: boolean;
  productsCount: number;
  attachedProducts: Array<{ id: string; name: string; nameAr: string | null }>;
  updatedAt: string;
}

interface StockMovementRow {
  id: string;
  delta: number;
  balanceAfter: number;
  reason: string;
  note: string | null;
  adminName: string;
  orderNumber: string | null;
  createdAt: string;
}

function AdminIngredientsInner() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageCatalogue(user.role);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [ingredients, setIngredients] = useState<IngredientRow[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    active: 0,
    lowStock: 0,
    outOfStock: 0,
    archived: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    totalPages: 1,
    totalCount: 0,
  });

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [filter, setFilter] = useState(searchParams.get("filter") || "all");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "ALL");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Edit / Create Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<IngredientRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);
  const [form, setForm] = useState({
    nameEn: "",
    nameAr: "",
    unit: "g",
    unitLabelEn: "g",
    unitLabelAr: "جم",
    unitPriceEgp: "0",
    stockQuantity: "1000",
    lowStockThreshold: "100",
    shelfLifeDays: "3",
    description: "",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE" | "ARCHIVED",
  });

  // Stock Adjust Modal
  const [stockTarget, setStockTarget] = useState<IngredientRow | null>(null);
  const [stockAdjust, setStockAdjust] = useState({
    delta: "",
    reason: "MANUAL_RECEIVE" as "MANUAL_RECEIVE" | "MANUAL_CORRECTION" | "MANUAL_WASTE",
    note: "",
  });
  const [adjustingStock, setAdjustingStock] = useState(false);

  // History Modal
  const [historyTarget, setHistoryTarget] = useState<IngredientRow | null>(null);
  const [movements, setMovements] = useState<StockMovementRow[]>([]);
  const [loadingMovements, setLoadingMovements] = useState(false);

  // Typed Delete Modal
  const [deleteTarget, setDeleteTarget] = useState<IngredientRow | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  // Mobile bottom sheet actions
  const [actionSheetRow, setActionSheetRow] = useState<IngredientRow | null>(null);

  const syncUrl = useCallback(
    (nextSearch: string, nextFilter: string, nextStatus: string, nextPage: number) => {
      const p = new URLSearchParams();
      if (nextSearch.trim()) p.set("search", nextSearch.trim());
      if (nextFilter !== "all") p.set("filter", nextFilter);
      if (nextStatus !== "ALL") p.set("status", nextStatus);
      if (nextPage > 1) p.set("page", String(nextPage));
      const qs = p.toString();
      router.replace(qs ? `/admin/ingredients?${qs}` : "/admin/ingredients", {
        scroll: false,
      });
    },
    [router]
  );

  const fetchIngredients = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({
          page: String(page),
          limit: "25",
        });
        if (search.trim()) params.set("search", search.trim());
        if (filter !== "all") params.set("filter", filter);
        if (statusFilter !== "ALL") params.set("status", statusFilter);

        const res = await fetch(`/api/v1/admin/ingredients?${params.toString()}`);
        const json = await res.json();
        if (json.success) {
          setIngredients(json.data);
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
    [search, filter, statusFilter, t.common.loadError]
  );

  useEffect(() => {
    let active = true;
    const initialPage = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    queueMicrotask(() => {
      if (active) void fetchIngredients(initialPage);
    });
    return () => {
      active = false;
    };
  }, [fetchIngredients, searchParams]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      nameEn: "",
      nameAr: "",
      unit: "g",
      unitLabelEn: "g",
      unitLabelAr: "جم",
      unitPriceEgp: "0",
      stockQuantity: "1000",
      lowStockThreshold: "100",
      shelfLifeDays: "3",
      description: "",
      status: "ACTIVE",
    });
    setModalOpen(true);
  };

  const openEdit = (ing: IngredientRow) => {
    setEditing(ing);
    setForm({
      nameEn: ing.nameEn || ing.name,
      nameAr: ing.nameAr || "",
      unit: ing.unit,
      unitLabelEn: ing.unitLabelEn || ing.unit,
      unitLabelAr: ing.unitLabelAr || "",
      unitPriceEgp: (ing.unitPricePiasters / 100).toFixed(2),
      stockQuantity: String(ing.stockQuantity),
      lowStockThreshold: String(ing.lowStockThreshold),
      shelfLifeDays: String(ing.shelfLifeDays),
      description: ing.description || "",
      status: ing.status === "ARCHIVED" ? "ARCHIVED" : ing.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    });
    setModalOpen(true);
  };

  const handleSaveIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.nameEn.trim()) return;
    setSaving(true);
    try {
      const payload = {
        name: form.nameEn.trim(),
        nameEn: form.nameEn.trim(),
        nameAr: form.nameAr.trim() || null,
        unit: form.unit.trim() || "g",
        unitLabelEn: form.unitLabelEn.trim() || form.unit.trim(),
        unitLabelAr: form.unitLabelAr.trim() || null,
        unitPriceEgp: Math.max(0, Number(form.unitPriceEgp) || 0),
        lowStockThreshold: Math.max(0, Number(form.lowStockThreshold) || 0),
        shelfLifeDays: Math.max(1, parseInt(form.shelfLifeDays, 10) || 3),
        description: form.description.trim() || null,
        status: form.status,
        ...(!editing ? { stockQuantity: Math.max(0, Number(form.stockQuantity) || 0) } : {}),
      };

      const url = editing
        ? `/api/v1/admin/ingredients/${editing.id}`
        : "/api/v1/admin/ingredients";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({
          variant: "success",
          title: editing
            ? isRtl
              ? "تم تحديث المكون"
              : "Ingredient updated"
            : isRtl
            ? "تم إضافة المكون"
            : "Ingredient created",
        });
        setModalOpen(false);
        await fetchIngredients(pagination.page);
      } else {
        pushToast({ variant: "error", title: json.message || "Error" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setSaving(false);
    }
  };

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editing) return;
    setUploadingPhoto(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch(`/api/v1/admin/ingredients/${editing.id}/image`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (json.success) {
        setEditing((prev) => (prev ? { ...prev, imageUrl: json.data.imageUrl } : prev));
        pushToast({ variant: "success", title: isRtl ? "تم رفع الصورة" : "Photo uploaded" });
        await fetchIngredients(pagination.page);
      } else {
        pushToast({ variant: "error", title: json.message || "Upload failed" });
      }
    } catch {
      pushToast({ variant: "error", title: "Upload error" });
    } finally {
      setUploadingPhoto(false);
    }
  };

  const handleAdjustStockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!stockTarget) return;
    const deltaVal = Number(stockAdjust.delta);
    if (!Number.isFinite(deltaVal) || deltaVal === 0 || stockAdjust.note.trim().length < 2) {
      pushToast({
        variant: "error",
        title: isRtl ? "أدخل الكمية والسبب" : "Enter non-zero quantity delta and reason",
      });
      return;
    }

    setAdjustingStock(true);
    try {
      const res = await fetch(`/api/v1/admin/ingredients/${stockTarget.id}/stock`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          delta: deltaVal,
          reason: stockAdjust.reason,
          note: stockAdjust.note.trim(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم تعديل المخزون" : "Stock updated" });
        setStockTarget(null);
        await fetchIngredients(pagination.page);
      } else {
        pushToast({ variant: "error", title: json.message || "Failed to adjust stock" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setAdjustingStock(false);
    }
  };

  const openHistory = async (ing: IngredientRow) => {
    setHistoryTarget(ing);
    setLoadingMovements(true);
    try {
      const res = await fetch(`/api/v1/admin/ingredients/${ing.id}/stock`);
      const json = await res.json();
      if (json.success) setMovements(json.data);
    } catch {
      setMovements([]);
    } finally {
      setLoadingMovements(false);
    }
  };

  const handleArchiveIngredient = async (ing: IngredientRow) => {
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/v1/admin/ingredients/${ing.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: "ARCHIVED" }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تمت الأرشفة" : "Ingredient archived" });
        setDeleteTarget(null);
        await fetchIngredients(pagination.page);
      } else {
        setDeleteError(json.message);
      }
    } catch {
      setDeleteError(t.common.loadError);
    } finally {
      setDeleting(false);
    }
  };

  const handleHardDeleteIngredient = async (typed: string, password: string) => {
    if (!deleteTarget) return;
    setDeleting(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/v1/admin/ingredients/${deleteTarget.id}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({ typedConfirmation: typed }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم الحذف النهائي" : "Ingredient deleted" });
        setDeleteTarget(null);
        await fetchIngredients(pagination.page);
      } else {
        setDeleteError(json.message || "Delete failed");
      }
    } catch {
      setDeleteError(t.common.loadError);
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.ingredients}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "إدارة أسعار الوحدات، حدود المخزون، والتعديلات الموثقة بالسبب."
              : "Manage ingredient unit pricing, stock thresholds, and audited stock adjustments."}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] min-h-[44px]"
          >
            <Plus size={16} strokeWidth={1.75} />
            <span>{isRtl ? "مكون جديد" : "New Ingredient"}</span>
          </button>
        )}
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "إجمالي المكونات" : "Total Ingredients", value: formatNumberLatin(summary.total, 0) },
          { label: t.statuses.ACTIVE, value: formatNumberLatin(summary.active, 0) },
          {
            label: t.statuses.LOW_STOCK,
            value: formatNumberLatin(summary.lowStock, 0),
            highlight: summary.lowStock > 0,
          },
          {
            label: t.statuses.OUT_OF_STOCK,
            value: formatNumberLatin(summary.outOfStock, 0),
            highlight: summary.outOfStock > 0,
          },
        ]}
      />

      {/* Search & URL Filters */}
      <AdminCard className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-5 relative flex items-center">
            <Search size={16} strokeWidth={1.75} className="absolute start-3 text-[#6B6B6B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                syncUrl(e.target.value, filter, statusFilter, 1);
              }}
              placeholder={isRtl ? "ابحث باسم المكون..." : "Search ingredient name..."}
              className="w-full h-10 ps-9 pe-3 border border-[#E8E8E8] rounded-[10px] text-sm"
            />
          </div>

          <div className="md:col-span-4 flex items-center gap-2">
            <SlidersHorizontal size={16} strokeWidth={1.75} className="text-[#6B6B6B] shrink-0" />
            <select
              value={filter}
              onChange={(e) => {
                setFilter(e.target.value);
                syncUrl(search, e.target.value, statusFilter, 1);
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
            >
              <option value="all">{t.common.all}</option>
              <option value="low-stock">{t.statuses.LOW_STOCK} / {t.statuses.OUT_OF_STOCK}</option>
              <option value="missing-arabic">{t.statuses.NEEDS_ARABIC}</option>
            </select>
          </div>

          <div className="md:col-span-3">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                syncUrl(search, filter, e.target.value, 1);
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
            >
              <option value="ALL">{t.common.status}: {t.common.all}</option>
              <option value="ACTIVE">{t.statuses.ACTIVE}</option>
              <option value="INACTIVE">{t.statuses.INACTIVE}</option>
              <option value="ARCHIVED">{t.statuses.ARCHIVED}</option>
            </select>
          </div>
        </div>
      </AdminCard>

      {loading ? (
        <TableSkeleton rows={6} cols={6} />
      ) : error ? (
        <ErrorState
          message={error}
          retryLabel={t.common.retry}
          onRetry={() => fetchIngredients(pagination.page)}
        />
      ) : ingredients.length === 0 ? (
        <EmptyState
          icon={<Wheat size={20} strokeWidth={1.75} />}
          title={t.common.noData}
          actionLabel={canEdit ? (isRtl ? "إضافة مكون" : "Add Ingredient") : undefined}
          onAction={canEdit ? openCreate : undefined}
        />
      ) : (
        <>
          {/* Desktop Table */}
          <AdminCard noPadding className="hidden md:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                    <th className="px-5 py-3 text-start">{isRtl ? "المكون" : "Ingredient"}</th>
                    <th className="px-5 py-3 text-start">{isRtl ? "سعر الوحدة" : "Unit Price"}</th>
                    <th className="px-5 py-3 text-start">{isRtl ? "المخزون" : "Stock"}</th>
                    <th className="px-5 py-3 text-start">{isRtl ? "الحد الأدنى" : "Low Threshold"}</th>
                    <th className="px-5 py-3 text-start">{isRtl ? "المنتجات" : "Products"}</th>
                    <th className="px-5 py-3 text-start">{t.common.status}</th>
                    <th className="px-5 py-3 text-end">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E8] text-[13px]">
                  {ingredients.map((ing) => (
                    <tr key={ing.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-3">
                          <div className="w-10 h-10 rounded-[10px] bg-[#FAFAFA] border border-[#E8E8E8] overflow-hidden flex items-center justify-center shrink-0">
                            {ing.imageUrl ? (
                              <Image
                                src={optimizeCloudinaryImage(ing.imageUrl, 120)}
                                alt={ing.nameAr || ing.name}
                                width={40}
                                height={40}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <Wheat size={16} strokeWidth={1.75} className="text-[#6B6B6B]" />
                            )}
                          </div>
                          <div>
                            <div className="flex items-center gap-1.5">
                              <span className="font-bold text-[#111111]">
                                {ing.nameAr || ing.nameEn}
                              </span>
                              {ing.missingArabic && (
                                <StatusChip label={t.statuses.NEEDS_ARABIC} tone="lowStock" />
                              )}
                            </div>
                            <p className="text-xs text-[#6B6B6B]">
                              {ing.nameEn} · {ing.unitLabelAr || ing.unit} ({ing.unitLabelEn})
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-5 py-3.5 font-bold tabular-nums text-[#111111] whitespace-nowrap">
                        {formatEgpFromPiasters(ing.unitPricePiasters, locale)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <span dir="ltr" className="font-bold tabular-nums text-[#111111]">
                            {formatNumberLatin(ing.stockQuantity, 2)} {ing.unitLabelEn}
                          </span>
                          {ing.isOutOfStock ? (
                            <StatusChip label={t.statuses.OUT_OF_STOCK} tone="failed" />
                          ) : ing.isLowStock ? (
                            <StatusChip label={t.statuses.LOW_STOCK} tone="lowStock" />
                          ) : null}
                        </div>
                      </td>
                      <td className="px-5 py-3.5 tabular-nums text-[#6B6B6B]">
                        {formatNumberLatin(ing.lowStockThreshold, 2)} {ing.unitLabelEn}
                      </td>
                      <td className="px-5 py-3.5 tabular-nums font-semibold text-[#111111]">
                        {formatNumberLatin(ing.productsCount, 0)}
                      </td>
                      <td className="px-5 py-3.5">
                        <StatusChip
                          label={(t.statuses as Record<string, string>)[ing.status] || ing.status}
                          tone={ing.status === "ACTIVE" ? "active" : "inactive"}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-end">
                        <div className="inline-flex items-center gap-1.5">
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setStockTarget(ing);
                                setStockAdjust({ delta: "", reason: "MANUAL_RECEIVE", note: "" });
                              }}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                            >
                              <ArrowUpDown size={13} strokeWidth={1.75} />
                              <span>{isRtl ? "مخزون" : "Stock"}</span>
                            </button>
                          )}
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => openEdit(ing)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                            >
                              <Edit3 size={13} strokeWidth={1.75} />
                              <span>{t.common.edit}</span>
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => openHistory(ing)}
                            title={isRtl ? "السجل" : "History"}
                            className="p-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-[#6B6B6B]"
                          >
                            <History size={14} strokeWidth={1.75} />
                          </button>
                          {canEdit && (
                            <button
                              type="button"
                              onClick={() => {
                                setDeleteError(null);
                                setDeleteTarget(ing);
                              }}
                              title={t.common.delete}
                              className="p-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:border-[#ED1C24] text-[#ED1C24]"
                            >
                              <Trash2 size={14} strokeWidth={1.75} />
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
          <div className="md:hidden space-y-3">
            {ingredients.map((ing) => (
              <AdminCard key={ing.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#111111]">
                      {ing.nameAr || ing.nameEn}
                    </p>
                    <p className="text-xs text-[#6B6B6B]">
                      {ing.nameEn} · {formatEgpFromPiasters(ing.unitPricePiasters, locale)}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setActionSheetRow(ing)}
                    className="w-11 h-11 rounded-[10px] border border-[#E8E8E8] flex items-center justify-center shrink-0"
                    aria-label={t.common.actions}
                  >
                    <MoreVertical size={18} strokeWidth={1.75} />
                  </button>
                </div>
                <div className="flex items-center justify-between text-xs pt-2 border-t border-[#E8E8E8]">
                  <span dir="ltr" className="font-bold tabular-nums">
                    {formatNumberLatin(ing.stockQuantity, 2)} {ing.unitLabelEn}
                  </span>
                  <div className="flex items-center gap-1.5">
                    {ing.isOutOfStock ? (
                      <StatusChip label={t.statuses.OUT_OF_STOCK} tone="failed" />
                    ) : ing.isLowStock ? (
                      <StatusChip label={t.statuses.LOW_STOCK} tone="lowStock" />
                    ) : null}
                    <StatusChip
                      label={(t.statuses as Record<string, string>)[ing.status] || ing.status}
                      tone={ing.status === "ACTIVE" ? "active" : "inactive"}
                    />
                  </div>
                </div>
              </AdminCard>
            ))}
          </div>

          {/* Pagination */}
          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[#6B6B6B]">
                {t.common.pageOf
                  .replace("{page}", String(pagination.page))
                  .replace("{total}", String(pagination.totalPages))}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => syncUrl(search, filter, statusFilter, pagination.page - 1)}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40 min-h-[40px]"
                >
                  {t.common.previous}
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => syncUrl(search, filter, statusFilter, pagination.page + 1)}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40 min-h-[40px]"
                >
                  {t.common.next}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Mobile Action Sheet */}
      <BottomSheet
        isOpen={Boolean(actionSheetRow)}
        onClose={() => setActionSheetRow(null)}
        title={actionSheetRow?.nameAr || actionSheetRow?.nameEn || ""}
      >
        {actionSheetRow && (
          <div className="space-y-2">
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const row = actionSheetRow;
                  setActionSheetRow(null);
                  setStockTarget(row);
                  setStockAdjust({ delta: "", reason: "MANUAL_RECEIVE", note: "" });
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border border-[#E8E8E8] text-sm font-semibold min-h-[44px]"
              >
                <ArrowUpDown size={16} strokeWidth={1.75} />
                <span>{isRtl ? "تعديل المخزون" : "Adjust Stock"}</span>
              </button>
            )}
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const row = actionSheetRow;
                  setActionSheetRow(null);
                  openEdit(row);
                }}
                className="w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border border-[#E8E8E8] text-sm font-semibold min-h-[44px]"
              >
                <Edit3 size={16} strokeWidth={1.75} />
                <span>{t.common.edit}</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                const row = actionSheetRow;
                setActionSheetRow(null);
                openHistory(row);
              }}
              className="w-full flex items-center gap-3 px-4 py-3 rounded-[10px] border border-[#E8E8E8] text-sm font-semibold min-h-[44px]"
            >
              <History size={16} strokeWidth={1.75} />
              <span>{isRtl ? "سجل الحركات" : "Stock & Audit History"}</span>
            </button>
            {canEdit && (
              <button
                type="button"
                onClick={() => {
                  const row = actionSheetRow;
                  setActionSheetRow(null);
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

      {/* Create / Edit Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-2xl w-full p-6 space-y-4 my-8">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold text-[#111111]">
                {editing
                  ? isRtl
                    ? `تعديل: ${editing.nameEn}`
                    : `Edit: ${editing.nameEn}`
                  : isRtl
                  ? "مكون جديد"
                  : "New Ingredient"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#6B6B6B]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSaveIngredient} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Name (EN) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.nameEn}
                    onChange={(e) => setForm({ ...form, nameEn: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    الاسم بالعربية (AR)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={form.nameAr}
                    onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Unit Label (EN) *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.unitLabelEn}
                    onChange={(e) =>
                      setForm({ ...form, unitLabelEn: e.target.value, unit: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    وحدة القياس بالعربية (AR)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={form.unitLabelAr}
                    onChange={(e) => setForm({ ...form, unitLabelAr: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "سعر الوحدة (ج.م)" : "Unit Price (EGP)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    value={form.unitPriceEgp}
                    onChange={(e) => setForm({ ...form, unitPriceEgp: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                {!editing && (
                  <div>
                    <label className="block text-xs font-semibold text-[#111111] mb-1">
                      {isRtl ? "الرصيد الافتتاحي" : "Initial Stock"}
                    </label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={form.stockQuantity}
                      onChange={(e) => setForm({ ...form, stockQuantity: e.target.value })}
                      className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "حد تنبيه النقص" : "Low-Stock Threshold"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="1"
                    value={form.lowStockThreshold}
                    onChange={(e) => setForm({ ...form, lowStockThreshold: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "الصلاحية (أيام)" : "Shelf Life (days)"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    value={form.shelfLifeDays}
                    onChange={(e) => setForm({ ...form, shelfLifeDays: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {t.common.status}
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm({
                        ...form,
                        status: e.target.value as "ACTIVE" | "INACTIVE" | "ARCHIVED",
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                  >
                    <option value="ACTIVE">{t.statuses.ACTIVE}</option>
                    <option value="INACTIVE">{t.statuses.INACTIVE}</option>
                    <option value="ARCHIVED">{t.statuses.ARCHIVED}</option>
                  </select>
                </div>
              </div>

              {editing && (
                <div className="pt-2 border-t border-[#E8E8E8] flex items-center justify-between gap-4">
                  <div className="flex items-center gap-3">
                    {editing.imageUrl && (
                      <Image
                        src={optimizeCloudinaryImage(editing.imageUrl, 120)}
                        alt={editing.nameEn}
                        width={48}
                        height={48}
                        className="w-12 h-12 rounded-[10px] object-cover border border-[#E8E8E8]"
                      />
                    )}
                    <label className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] hover:bg-[#FAFAFA] text-xs font-semibold cursor-pointer">
                      <Upload size={14} strokeWidth={1.75} />
                      <span>
                        {uploadingPhoto
                          ? isRtl
                            ? "جاري الرفع..."
                            : "Uploading..."
                          : isRtl
                          ? "رفع صورة المكون"
                          : "Upload Ingredient Photo"}
                      </span>
                      <input
                        type="file"
                        accept="image/jpeg,image/png,image/webp"
                        onChange={handlePhotoUpload}
                        className="hidden"
                      />
                    </label>
                  </div>
                </div>
              )}

              <div className="flex justify-end gap-3 pt-3 border-t border-[#E8E8E8]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-sm font-semibold disabled:opacity-50"
                >
                  {saving ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Stock Adjustment Modal */}
      {stockTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <div>
                <h3 className="text-base font-bold text-[#111111]">
                  {isRtl ? "تسوية المخزون" : "Adjust Stock"}
                </h3>
                <p className="text-xs text-[#6B6B6B]">
                  {stockTarget.nameAr || stockTarget.nameEn} ·{" "}
                  <span dir="ltr" className="font-bold">
                    {stockTarget.stockQuantity} {stockTarget.unitLabelEn}
                  </span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStockTarget(null)}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B6B6B]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleAdjustStockSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  {isRtl ? "نوع الحركة" : "Movement Reason"}
                </label>
                <select
                  value={stockAdjust.reason}
                  onChange={(e) =>
                    setStockAdjust({
                      ...stockAdjust,
                      reason: e.target.value as
                        | "MANUAL_RECEIVE"
                        | "MANUAL_CORRECTION"
                        | "MANUAL_WASTE",
                    })
                  }
                  className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                >
                  <option value="MANUAL_RECEIVE">
                    {isRtl ? "استلام شحنة جديدة (+)" : "Receive stock (+)"}
                  </option>
                  <option value="MANUAL_CORRECTION">
                    {isRtl ? "تصحيح جرد (+/-)" : "Inventory correction (+/-)"}
                  </option>
                  <option value="MANUAL_WASTE">
                    {isRtl ? "إهلاك / هدر (-)" : "Waste / spoilage (-)"}
                  </option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  {isRtl
                    ? `التغيير في الكمية (${stockTarget.unitLabelEn}) *`
                    : `Quantity delta (${stockTarget.unitLabelEn}) *`}
                </label>
                <input
                  type="number"
                  required
                  step="0.5"
                  value={stockAdjust.delta}
                  onChange={(e) => setStockAdjust({ ...stockAdjust, delta: e.target.value })}
                  placeholder={stockAdjust.reason === "MANUAL_WASTE" ? "-50" : "250"}
                  className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  {isRtl ? "السبب (مطلوب للتدقيق) *" : "Audit Reason Note *"}
                </label>
                <input
                  type="text"
                  required
                  minLength={2}
                  value={stockAdjust.note}
                  onChange={(e) => setStockAdjust({ ...stockAdjust, note: e.target.value })}
                  placeholder={isRtl ? "مثال: فاتورة مورد رقم 104" : "e.g. Supplier delivery #104"}
                  className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-[#E8E8E8]">
                <button
                  type="button"
                  onClick={() => setStockTarget(null)}
                  className="px-4 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={adjustingStock}
                  className="px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-sm font-semibold disabled:opacity-50"
                >
                  {adjustingStock ? t.common.saving : t.common.confirm}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* History Drawer Modal */}
      {historyTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-3xl w-full p-6 space-y-5 my-8 max-h-[85dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold text-[#111111]">
                {historyTarget.nameAr || historyTarget.nameEn} —{" "}
                {isRtl ? "سجل المخزون والتغييرات" : "Stock Movements & Audit History"}
              </h3>
              <button
                type="button"
                onClick={() => setHistoryTarget(null)}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B6B6B]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <div className="space-y-2">
              <h4 className="text-xs font-bold uppercase text-[#6B6B6B]">
                {isRtl ? "حركات المخزون" : "Stock Movements"}
              </h4>
              {loadingMovements ? (
                <TableSkeleton rows={3} cols={4} />
              ) : movements.length === 0 ? (
                <p className="text-xs text-[#6B6B6B] py-3">
                  {isRtl ? "لا توجد حركات مسجلة بعد." : "No stock movements recorded yet."}
                </p>
              ) : (
                <div className="overflow-x-auto border border-[#E8E8E8] rounded-xl">
                  <table className="w-full text-start text-xs">
                    <thead>
                      <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] font-bold uppercase text-[#6B6B6B]">
                        <th className="px-3 py-2 text-start">{isRtl ? "الفرق" : "Delta"}</th>
                        <th className="px-3 py-2 text-start">{isRtl ? "الرصيد" : "After"}</th>
                        <th className="px-3 py-2 text-start">{isRtl ? "السبب" : "Reason"}</th>
                        <th className="px-3 py-2 text-start">{isRtl ? "بواسطة" : "By"}</th>
                        <th className="px-3 py-2 text-start">{isRtl ? "الوقت" : "When"}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E8E8]">
                      {movements.map((m) => (
                        <tr key={m.id}>
                          <td
                            dir="ltr"
                            className={`px-3 py-2 font-bold tabular-nums ${
                              m.delta > 0 ? "text-[#111111]" : "text-[#ED1C24]"
                            }`}
                          >
                            {m.delta > 0 ? `+${m.delta}` : m.delta}
                          </td>
                          <td dir="ltr" className="px-3 py-2 tabular-nums">
                            {m.balanceAfter}
                          </td>
                          <td className="px-3 py-2">
                            <span className="font-semibold">{m.reason}</span>
                            {m.note && <span className="text-[#6B6B6B]"> · {m.note}</span>}
                          </td>
                          <td className="px-3 py-2">{m.adminName}</td>
                          <td className="px-3 py-2 text-[#6B6B6B] tabular-nums">
                            {formatCairoDateTime(m.createdAt, locale)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="space-y-2 pt-2">
              <h4 className="text-xs font-bold uppercase text-[#6B6B6B]">
                {isRtl ? "سجل التعديلات" : "Field Audit History"}
              </h4>
              <EntityHistoryPanel entityType="INGREDIENT" entityId={historyTarget.id} />
            </div>
          </div>
        </div>
      )}

      {/* Typed Delete Guard Modal */}
      {deleteTarget && (
        <TypedDeleteModal
          isOpen={Boolean(deleteTarget)}
          onClose={() => setDeleteTarget(null)}
          locale={locale}
          entityName={deleteTarget.name}
          entityTypeLabel={isRtl ? "المكون" : "Ingredient"}
          expectedConfirmation={deleteTarget.name}
          blocked={deleteTarget.productsCount > 0}
          blockedReasonEn={`Used in ${deleteTarget.productsCount} product(s): ${deleteTarget.attachedProducts
            .map((p) => p.name)
            .join(", ")}`}
          blockedReasonAr={`مستخدم في ${deleteTarget.productsCount} منتج: ${deleteTarget.attachedProducts
            .map((p) => p.nameAr || p.name)
            .join("، ")}`}
          removedItemsSummary={[
            `${isRtl ? "المكون:" : "Ingredient:"} ${deleteTarget.name}`,
            `${isRtl ? "سجلات حركات المخزون المرتبطة" : "Related stock movement records"}`,
          ]}
          loading={deleting}
          error={deleteError}
          onArchive={() => handleArchiveIngredient(deleteTarget)}
          onHardDelete={handleHardDeleteIngredient}
        />
      )}
    </div>
  );
}

export default function AdminIngredientsPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={6} />}>
      <AdminIngredientsInner />
    </Suspense>
  );
}
