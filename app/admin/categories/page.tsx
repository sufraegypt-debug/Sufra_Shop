"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
  TableSkeleton,
  resolveOrderTone,
} from "../_components/AdminPrimitives";
import { FolderTree, Plus, Edit3, Archive, RotateCcw, X } from "lucide-react";
import { formatCairoDate, formatNumberLatin } from "@/lib/admin/format";
import { canManageCatalogue } from "@/lib/admin/roles";

interface CategoryRow {
  id: string;
  name: string;
  nameAr: string | null;
  slug: string;
  description: string | null;
  isActive: boolean;
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "DELETED";
  productsCount: number;
  createdAt: string;
  updatedAt: string;
}

export default function AdminCategoriesPage() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageCatalogue(user.role);

  const [categories, setCategories] = useState<CategoryRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<CategoryRow | null>(null);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    name: "",
    nameAr: "",
    description: "",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE" | "ARCHIVED",
  });

  const loadCategories = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/categories");
      const json = await res.json();
      if (json.success) {
        setCategories(json.data);
      } else {
        setError(json.message || t.common.loadError);
      }
    } catch {
      setError(t.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.common.loadError]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadCategories();
    });
    return () => {
      active = false;
    };
  }, [loadCategories]);

  const openCreate = () => {
    setEditing(null);
    setForm({ name: "", nameAr: "", description: "", status: "ACTIVE" });
    setModalOpen(true);
  };

  const openEdit = (cat: CategoryRow) => {
    setEditing(cat);
    setForm({
      name: cat.name,
      nameAr: cat.nameAr || "",
      description: cat.description || "",
      status: cat.status === "ARCHIVED" ? "ARCHIVED" : cat.status === "INACTIVE" ? "INACTIVE" : "ACTIVE",
    });
    setModalOpen(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    setSaving(true);
    try {
      const url = editing
        ? `/api/v1/admin/categories/${editing.id}`
        : "/api/v1/admin/categories";
      const method = editing ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          nameAr: form.nameAr.trim() || null,
          description: form.description.trim() || null,
          status: form.status,
          isActive: form.status === "ACTIVE",
        }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({
          variant: "success",
          title: editing
            ? isRtl
              ? "تم تحديث القسم"
              : "Category updated"
            : isRtl
            ? "تم إنشاء القسم"
            : "Category created",
        });
        setModalOpen(false);
        await loadCategories();
      } else {
        pushToast({ variant: "error", title: json.message || "Error" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setSaving(false);
    }
  };

  const quickStatus = async (cat: CategoryRow, nextStatus: "ACTIVE" | "INACTIVE" | "ARCHIVED") => {
    try {
      const res = await fetch(`/api/v1/admin/categories/${cat.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم تحديث الحالة" : "Status updated" });
        await loadCategories();
      } else {
        pushToast({ variant: "error", title: json.message || "Error" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    }
  };

  const missingArCount = categories.filter((c) => !c.nameAr).length;
  const activeCount = categories.filter((c) => c.status === "ACTIVE").length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.categories}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "إدارة أقسام المنيو باللغتين العربية والإنجليزية."
              : "Manage menu categories in both Arabic and English."}
          </p>
        </div>

        {canEdit && (
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] min-h-[44px]"
          >
            <Plus size={16} strokeWidth={1.75} />
            <span>{isRtl ? "قسم جديد" : "New Category"}</span>
          </button>
        )}
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "إجمالي الأقسام" : "Total Categories", value: formatNumberLatin(categories.length, 0) },
          { label: isRtl ? "النشطة" : "Active", value: formatNumberLatin(activeCount, 0) },
          {
            label: isRtl ? "ينقصها العربي" : "Missing Arabic",
            value: formatNumberLatin(missingArCount, 0),
            highlight: missingArCount > 0,
          },
          {
            label: isRtl ? "المؤرشفة" : "Archived",
            value: formatNumberLatin(categories.filter((c) => c.status === "ARCHIVED").length, 0),
          },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={4} cols={5} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t.common.retry} onRetry={loadCategories} />
      ) : categories.length === 0 ? (
        <EmptyState
          icon={<FolderTree size={20} strokeWidth={1.75} />}
          title={isRtl ? "لا توجد أقسام بعد" : "No categories yet"}
          actionLabel={canEdit ? (isRtl ? "إضافة أول قسم" : "Create Category") : undefined}
          onAction={canEdit ? openCreate : undefined}
        />
      ) : (
        <AdminCard noPadding className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                  <th className="px-5 py-3 text-start">{isRtl ? "الاسم (عربي / إنجليزي)" : "Name (AR / EN)"}</th>
                  <th className="px-5 py-3 text-start">{isRtl ? "الرابط" : "Slug"}</th>
                  <th className="px-5 py-3 text-start">{t.nav.items.products}</th>
                  <th className="px-5 py-3 text-start">{t.common.status}</th>
                  <th className="px-5 py-3 text-start">{t.common.updatedAt}</th>
                  <th className="px-5 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8] text-[13px]">
                {categories.map((cat) => (
                  <tr key={cat.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#111111]">
                          {cat.nameAr || cat.name}
                        </span>
                        {!cat.nameAr && (
                          <StatusChip label={t.statuses.NEEDS_ARABIC} tone="lowStock" />
                        )}
                      </div>
                      <p className="text-xs text-[#6B6B6B]">{cat.name}</p>
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#6B6B6B]" dir="ltr">
                      {cat.slug}
                    </td>
                    <td className="px-5 py-3.5 font-bold tabular-nums text-[#111111]">
                      {formatNumberLatin(cat.productsCount, 0)}
                    </td>
                    <td className="px-5 py-3.5">
                      <StatusChip
                        label={(t.statuses as Record<string, string>)[cat.status] || cat.status}
                        tone={resolveOrderTone(cat.status)}
                      />
                    </td>
                    <td className="px-5 py-3.5 text-xs text-[#6B6B6B] tabular-nums">
                      {formatCairoDate(cat.updatedAt, locale)}
                    </td>
                    <td className="px-5 py-3.5 text-end">
                      {canEdit && (
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(cat)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                          >
                            <Edit3 size={14} strokeWidth={1.75} />
                            <span>{t.common.edit}</span>
                          </button>
                          {cat.status !== "ARCHIVED" ? (
                            <button
                              type="button"
                              onClick={() => quickStatus(cat, "ARCHIVED")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold text-[#6B6B6B]"
                            >
                              <Archive size={14} strokeWidth={1.75} />
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => quickStatus(cat, "ACTIVE")}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                            >
                              <RotateCcw size={14} strokeWidth={1.75} />
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}

      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold text-[#111111]">
                {editing ? (isRtl ? "تعديل القسم" : "Edit Category") : isRtl ? "قسم جديد" : "New Category"}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B6B6B] hover:bg-[#FAFAFA]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  {isRtl ? "الاسم بالإنجليزية *" : "Name (EN) *"}
                </label>
                <input
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  {isRtl ? "الاسم بالعربية" : "Name (AR)"}
                </label>
                <input
                  type="text"
                  dir="rtl"
                  value={form.nameAr}
                  onChange={(e) => setForm({ ...form, nameAr: e.target.value })}
                  className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  {t.common.status}
                </label>
                <select
                  value={form.status}
                  onChange={(e) =>
                    setForm({ ...form, status: e.target.value as "ACTIVE" | "INACTIVE" | "ARCHIVED" })
                  }
                  className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                >
                  <option value="ACTIVE">{t.statuses.ACTIVE}</option>
                  <option value="INACTIVE">{t.statuses.INACTIVE}</option>
                  <option value="ARCHIVED">{t.statuses.ARCHIVED}</option>
                </select>
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-[#E8E8E8]">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="px-4 py-2 border border-[#E8E8E8] rounded-[10px] text-sm font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-sm font-semibold disabled:opacity-50"
                >
                  {saving ? t.common.saving : t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
