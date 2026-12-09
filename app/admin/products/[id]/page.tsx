"use client";

import React, { useEffect, useState, useCallback, useMemo } from "react";
import Link from "next/link";
import Image from "next/image";
import { useParams, useRouter } from "next/navigation";
import { useAdmin } from "../../_components/AdminProvider";
import {
  AdminCard,
  CardsSkeleton,
  EmptyState,
  ErrorState,
  StatusChip,
  UnsavedChangesBar,
  resolveOrderTone,
} from "../../_components/AdminPrimitives";
import TypedDeleteModal from "../../_components/TypedDeleteModal";
import EntityHistoryPanel from "../../_components/EntityHistoryPanel";
import AdminReAuthModal from "@/app/_Components/AdminReAuthModal";
import IngredientSlider from "@/app/_Components/IngredientSlider";
import {
  formatEgpFromPiasters,
  optimizeCloudinaryImage,
} from "@/lib/admin/format";
import { canManageCatalogue } from "@/lib/admin/roles";
import {
  ArrowLeft,
  ArrowUp,
  ArrowDown,
  FileText,
  Image as ImageIcon,
  Wheat,
  History,
  Upload,
  Star,
  Trash2,
  Power,
  Archive,
  AlertTriangle,
  GripVertical,
  Plus,
} from "lucide-react";

interface ProductImageItem {
  id: string;
  imageUrl: string;
  cloudinaryPublicId: string | null;
  isPrimary: boolean;
  displayOrder: number;
  width: number | null;
  height: number | null;
  bytes: number | null;
  dominantColor: string | null;
  altEn: string | null;
  altAr: string | null;
}

interface ProductIngredientItem {
  id: string;
  ingredientId: string;
  ingredientName: string;
  ingredientNameAr: string | null;
  ingredientStock: number;
  lowStockThreshold: number;
  unitLabelEn: string;
  unitLabelAr: string | null;
  unitPricePiasters: number;
  defaultQuantity: number;
  minQuantity: number;
  maxQuantity: number;
  step: number;
  sortOrder: number;
  deltaAtMinPiasters: number;
  deltaAtMaxPiasters: number;
  isRequired: boolean;
  isActive: boolean;
}

interface ProductDetailData {
  id: string;
  categoryId: string;
  category: { id: string; name: string; nameAr: string | null; slug: string } | null;
  sku: string | null;
  name: string;
  nameEn: string;
  nameAr: string | null;
  slug: string;
  slugEn: string;
  slugAr: string | null;
  shortDescEn: string | null;
  shortDescAr: string | null;
  longDescEn: string | null;
  longDescAr: string | null;
  prepNoteEn: string | null;
  prepNoteAr: string | null;
  cardBadgeEn: string | null;
  cardBadgeAr: string | null;
  basePrice: number;
  basePricePiasters: number;
  discountType: "NONE" | "PERCENTAGE" | "FIXED";
  discountValue: number;
  discountedPrice: number;
  costPerUnitPiasters: number;
  packagingCostPiasters: number;
  calories: number | null;
  allergens: string[];
  tags: string[];
  visibility: "VISIBLE" | "HIDDEN";
  status: "ACTIVE" | "INACTIVE" | "ARCHIVED" | "DELETED";
  imageUrl: string | null;
  prepTime: number;
  servingsDefault: number;
  isFeatured: boolean;
  isActive: boolean;
  recipeVideoUrl: string | null;
  ordersCount: number;
  guardrails: {
    costFloorPiasters: number;
    defaultPricePiasters: number;
    minPricePiasters: number;
    maxPricePiasters: number;
    minMarginPercent: number | null;
    defaultMarginPercent: number | null;
    belowCostBlocked: boolean;
    lowMarginWarning: boolean;
  };
  deleteGuard: {
    allowed: boolean;
    reasonEn: string | null;
    reasonAr: string | null;
  };
  images: ProductImageItem[];
  ingredients: ProductIngredientItem[];
}

interface AllIngredientOption {
  id: string;
  name: string;
  nameEn: string;
  nameAr: string | null;
  unitLabelEn: string;
  unitPricePiasters: number;
  stockQuantity: number;
}

export default function AdminProductDetailPage() {
  const params = useParams();
  const router = useRouter();
  const productId = params?.id as string;
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageCatalogue(user.role);

  const [activeTab, setActiveTab] = useState<"details" | "gallery" | "ingredients" | "history">("details");
  const [previewLang, setPreviewLang] = useState<"en" | "ar">("ar");
  const [product, setProduct] = useState<ProductDetailData | null>(null);
  const [categories, setCategories] = useState<Array<{ id: string; name: string; nameAr: string | null }>>([]);
  const [allIngredients, setAllIngredients] = useState<AllIngredientOption[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [formState, setFormState] = useState({
    categoryId: "",
    sku: "",
    nameEn: "",
    nameAr: "",
    slugEn: "",
    slugAr: "",
    shortDescEn: "",
    shortDescAr: "",
    longDescEn: "",
    longDescAr: "",
    prepNoteEn: "",
    prepNoteAr: "",
    cardBadgeEn: "",
    cardBadgeAr: "",
    basePrice: "0",
    discountType: "NONE" as "NONE" | "PERCENTAGE" | "FIXED",
    discountValue: "0",
    costPerUnitEgp: "0",
    packagingCostEgp: "0",
    calories: "",
    allergens: "",
    tags: "",
    prepTime: "35",
    servingsDefault: "2",
    recipeVideoUrl: "",
    visibility: "VISIBLE" as "VISIBLE" | "HIDDEN",
    status: "ACTIVE" as "ACTIVE" | "INACTIVE" | "ARCHIVED",
    isFeatured: false,
  });
  const [initialSerialized, setInitialSerialized] = useState("");
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [saving, setSaving] = useState(false);

  // Gallery upload & alt editing state
  const [uploadingImage, setUploadingImage] = useState(false);
  const [uploadIsPrimary, setUploadIsPrimary] = useState(false);
  const [uploadAltEn, setUploadAltEn] = useState("");
  const [uploadAltAr, setUploadAltAr] = useState("");
  const [dragImageId, setDragImageId] = useState<string | null>(null);
  const [reAuthDeleteImgId, setReAuthDeleteImgId] = useState<string | null>(null);

  // Ingredients attach & edit state
  const [attachForm, setAttachForm] = useState({
    ingredientId: "",
    defaultQuantity: "1",
    minQuantity: "0",
    maxQuantity: "3",
    step: "1",
  });
  const [attaching, setAttaching] = useState(false);
  const [piEdits, setPiEdits] = useState<
    Record<string, { defaultQuantity: string; minQuantity: string; maxQuantity: string; step: string }>
  >({});
  const [dragPiId, setDragPiId] = useState<string | null>(null);

  // Delete / Archive modal
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletingProduct, setDeletingProduct] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [prodRes, catRes, ingRes] = await Promise.all([
        fetch(`/api/v1/admin/products/${productId}`),
        fetch("/api/v1/admin/categories"),
        fetch("/api/v1/admin/ingredients?limit=100"),
      ]);
      const prodJson = await prodRes.json();
      const catJson = await catRes.json();
      const ingJson = await ingRes.json();

      if (catJson.success) setCategories(catJson.data);
      if (ingJson.success) {
        setAllIngredients(ingJson.data);
        if (ingJson.data.length > 0 && !attachForm.ingredientId) {
          setAttachForm((prev) => ({ ...prev, ingredientId: ingJson.data[0].id }));
        }
      }

      if (prodJson.success && prodJson.data) {
        const p: ProductDetailData = prodJson.data;
        setProduct(p);
        const nextForm = {
          categoryId: p.categoryId,
          sku: p.sku || "",
          nameEn: p.nameEn || p.name,
          nameAr: p.nameAr || "",
          slugEn: p.slugEn || p.slug,
          slugAr: p.slugAr || "",
          shortDescEn: p.shortDescEn || "",
          shortDescAr: p.shortDescAr || "",
          longDescEn: p.longDescEn || "",
          longDescAr: p.longDescAr || "",
          prepNoteEn: p.prepNoteEn || "",
          prepNoteAr: p.prepNoteAr || "",
          cardBadgeEn: p.cardBadgeEn || "",
          cardBadgeAr: p.cardBadgeAr || "",
          basePrice: (p.basePricePiasters / 100).toString(),
          discountType: p.discountType,
          discountValue: String(p.discountValue ?? 0),
          costPerUnitEgp: (p.costPerUnitPiasters / 100).toString(),
          packagingCostEgp: (p.packagingCostPiasters / 100).toString(),
          calories: p.calories !== null ? String(p.calories) : "",
          allergens: (p.allergens || []).join(", "),
          tags: (p.tags || []).join(", "),
          prepTime: String(p.prepTime ?? 35),
          servingsDefault: String(p.servingsDefault ?? 2),
          recipeVideoUrl: p.recipeVideoUrl || "",
          visibility: p.visibility,
          status: p.status === "DELETED" ? "INACTIVE" : p.status,
          isFeatured: p.isFeatured,
        };
        setFormState(nextForm);
        setInitialSerialized(JSON.stringify(nextForm));

        const edits: Record<
          string,
          { defaultQuantity: string; minQuantity: string; maxQuantity: string; step: string }
        > = {};
        for (const pi of p.ingredients) {
          edits[pi.id] = {
            defaultQuantity: String(pi.defaultQuantity),
            minQuantity: String(pi.minQuantity),
            maxQuantity: String(pi.maxQuantity),
            step: String(pi.step),
          };
        }
        setPiEdits(edits);
      } else {
        setError(prodJson.message || t.common.loadError);
      }
    } catch {
      setError(t.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [productId, t.common.loadError, attachForm.ingredientId]);

  useEffect(() => {
    if (!productId) return;
    let active = true;
    queueMicrotask(() => {
      if (active) void loadData();
    });
    return () => {
      active = false;
    };
  }, [productId, loadData]);

  const isDirty = Boolean(initialSerialized && JSON.stringify(formState) !== initialSerialized);

  // Confirm dialog before browser close/reload with unsaved changes
  useEffect(() => {
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      if (!isDirty) return;
      e.preventDefault();
      e.returnValue = t.common.unsavedConfirm;
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [isDirty, t.common.unsavedConfirm]);

  // Live cost floor & preview computations
  const livePricingCheck = useMemo(() => {
    const basePiasters = Math.max(0, Math.round((Number(formState.basePrice) || 0) * 100));
    const costFloor =
      Math.max(0, Math.round((Number(formState.costPerUnitEgp) || 0) * 100)) +
      Math.max(0, Math.round((Number(formState.packagingCostEgp) || 0) * 100));
    const discVal = Math.max(0, Number(formState.discountValue) || 0);

    const minDelta = (product?.ingredients || []).reduce(
      (sum, pi) => sum + Math.round((pi.minQuantity - pi.defaultQuantity) * pi.unitPricePiasters),
      0
    );
    const maxDelta = (product?.ingredients || []).reduce(
      (sum, pi) => sum + Math.round((pi.maxQuantity - pi.defaultQuantity) * pi.unitPricePiasters),
      0
    );

    const applyDisc = (prePiasters: number) => {
      if (formState.discountType === "PERCENTAGE" && discVal > 0) {
        return Math.max(0, prePiasters - Math.round((prePiasters * discVal) / 100));
      }
      if (formState.discountType === "FIXED" && discVal > 0) {
        return Math.max(0, prePiasters - Math.round(discVal * 100));
      }
      return prePiasters;
    };

    const minFinal = applyDisc(Math.max(0, basePiasters + minDelta));
    const defaultFinal = applyDisc(basePiasters);
    const maxFinal = applyDisc(Math.max(0, basePiasters + maxDelta));
    const minMargin =
      minFinal > 0 && costFloor > 0 ? Number((((minFinal - costFloor) / minFinal) * 100).toFixed(1)) : null;

    return {
      costFloor,
      minFinal,
      defaultFinal,
      maxFinal,
      minMargin,
      belowCost: costFloor > 0 && minFinal < costFloor,
      lowMargin: minMargin !== null && minFinal >= costFloor && minMargin < 20,
    };
  }, [formState, product?.ingredients]);

  const handleSaveDetails = async () => {
    if (!formState.nameEn.trim()) {
      pushToast({ variant: "error", title: t.common.requiredField });
      return;
    }
    if (livePricingCheck.belowCost) {
      pushToast({
        variant: "error",
        title: isRtl
          ? "السعر الأدنى أقل من تكلفة الوحدة والتغليف"
          : "Cheapest combination sells below cost floor",
      });
      return;
    }

    setSaving(true);
    try {
      const payload = {
        categoryId: formState.categoryId,
        sku: formState.sku.trim() || null,
        nameEn: formState.nameEn.trim(),
        nameAr: formState.nameAr.trim() || null,
        slugEn: formState.slugEn.trim() || undefined,
        slugAr: formState.slugAr.trim() || null,
        shortDescEn: formState.shortDescEn.trim() || null,
        shortDescAr: formState.shortDescAr.trim() || null,
        longDescEn: formState.longDescEn.trim() || null,
        longDescAr: formState.longDescAr.trim() || null,
        prepNoteEn: formState.prepNoteEn.trim() || null,
        prepNoteAr: formState.prepNoteAr.trim() || null,
        cardBadgeEn: formState.cardBadgeEn.trim() || null,
        cardBadgeAr: formState.cardBadgeAr.trim() || null,
        basePrice: Number(formState.basePrice) || 0,
        discountType: formState.discountType,
        discountValue: Number(formState.discountValue) || 0,
        costPerUnitEgp: Number(formState.costPerUnitEgp) || 0,
        packagingCostEgp: Number(formState.packagingCostEgp) || 0,
        calories: formState.calories.trim() ? parseInt(formState.calories, 10) : null,
        allergens: formState.allergens
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        tags: formState.tags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        prepTime: parseInt(formState.prepTime, 10) || 35,
        servingsDefault: parseInt(formState.servingsDefault, 10) || 2,
        recipeVideoUrl: formState.recipeVideoUrl.trim() || null,
        visibility: formState.visibility,
        status: formState.status,
        isFeatured: formState.isFeatured,
      };

      const res = await fetch(`/api/v1/admin/products/${productId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم حفظ المنتج" : "Product saved" });
        await loadData();
      } else {
        pushToast({ variant: "error", title: json.message || "Failed to save product" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadImage = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      fd.append("isPrimary", String(uploadIsPrimary));
      if (uploadAltEn.trim()) fd.append("altEn", uploadAltEn.trim());
      if (uploadAltAr.trim()) fd.append("altAr", uploadAltAr.trim());

      const res = await fetch(`/api/v1/admin/products/${productId}/images`, {
        method: "POST",
        body: fd,
      });
      const json = await res.json();
      if (json.success) {
        pushToast({
          variant: json.warning ? "info" : "success",
          title: json.warning
            ? isRtl
              ? "تم الرفع (الصورة أقل من 1200x900 الموصى به)"
              : "Uploaded with warning: below recommended 1200x900"
            : isRtl
            ? "تم رفع الصورة"
            : "Image uploaded",
        });
        setUploadAltEn("");
        setUploadAltAr("");
        await loadData();
      } else {
        pushToast({ variant: "error", title: json.message || "Upload rejected" });
      }
    } catch {
      pushToast({ variant: "error", title: "Upload error" });
    } finally {
      setUploadingImage(false);
      e.target.value = "";
    }
  };

  const handleImageOrderSwap = async (targetImgId: string) => {
    if (!product || !dragImageId || dragImageId === targetImgId) return;
    const list = [...product.images];
    const fromIdx = list.findIndex((i) => i.id === dragImageId);
    const toIdx = list.findIndex((i) => i.id === targetImgId);
    if (fromIdx === -1 || toIdx === -1) return;

    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    setProduct({ ...product, images: list });
    setDragImageId(null);

    await fetch(`/api/v1/admin/products/${productId}/images/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedImageIds: list.map((i) => i.id) }),
    });
  };

  const handleSetPrimary = async (imageId: string) => {
    const res = await fetch(`/api/v1/admin/products/${productId}/images/${imageId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isPrimary: true }),
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم تعيين الصورة الرئيسية" : "Primary image set" });
      await loadData();
    }
  };

  const handleSaveAlt = async (img: ProductImageItem) => {
    const res = await fetch(`/api/v1/admin/products/${productId}/images/${img.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ altEn: img.altEn, altAr: img.altAr }),
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم حفظ النص البديل" : "Alt text saved" });
    }
  };

  const handleConfirmDeleteImage = async (password: string) => {
    if (!reAuthDeleteImgId) return;
    const res = await fetch(
      `/api/v1/admin/products/${productId}/images/${reAuthDeleteImgId}`,
      {
        method: "DELETE",
        headers: { "x-admin-password": password },
      }
    );
    const json = await res.json();
    if (!res.ok || !json.success) {
      throw new Error(json.message || "Failed to delete image");
    }
    setReAuthDeleteImgId(null);
    pushToast({ variant: "success", title: isRtl ? "تم حذف الصورة" : "Image deleted" });
    await loadData();
  };

  const handleAttachIngredient = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!attachForm.ingredientId) return;
    setAttaching(true);
    try {
      const res = await fetch(`/api/v1/admin/products/${productId}/ingredients`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ingredientId: attachForm.ingredientId,
          defaultQuantity: Number(attachForm.defaultQuantity),
          minQuantity: Number(attachForm.minQuantity),
          maxQuantity: Number(attachForm.maxQuantity),
          step: Number(attachForm.step) || 1,
        }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم ربط المكون" : "Ingredient attached" });
        await loadData();
      } else {
        pushToast({ variant: "error", title: json.message || "Failed to attach" });
      }
    } finally {
      setAttaching(false);
    }
  };

  const handleUpdateIngredientRow = async (piId: string) => {
    const vals = piEdits[piId];
    if (!vals) return;
    const res = await fetch(`/api/v1/admin/products/${productId}/ingredients/${piId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        defaultQuantity: Number(vals.defaultQuantity),
        minQuantity: Number(vals.minQuantity),
        maxQuantity: Number(vals.maxQuantity),
        step: Number(vals.step) || 1,
      }),
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم تحديث حدود المكون" : "Bounds updated" });
      await loadData();
    } else {
      pushToast({ variant: "error", title: json.message || "Invalid bounds" });
    }
  };

  const handleReorderIngredient = async (fromId: string, toId: string) => {
    if (!product || fromId === toId) return;
    const list = [...product.ingredients];
    const fromIdx = list.findIndex((x) => x.id === fromId);
    const toIdx = list.findIndex((x) => x.id === toId);
    if (fromIdx === -1 || toIdx === -1) return;
    const [moved] = list.splice(fromIdx, 1);
    list.splice(toIdx, 0, moved);
    setProduct({ ...product, ingredients: list });

    await fetch(`/api/v1/admin/products/${productId}/ingredients/reorder`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ orderedIds: list.map((x) => x.id) }),
    });
  };

  const handleMoveIngredientStep = async (idx: number, dir: -1 | 1) => {
    if (!product) return;
    const targetIdx = idx + dir;
    if (targetIdx < 0 || targetIdx >= product.ingredients.length) return;
    await handleReorderIngredient(product.ingredients[idx].id, product.ingredients[targetIdx].id);
  };

  const handleDetachIngredient = async (piId: string) => {
    const res = await fetch(`/api/v1/admin/products/${productId}/ingredients/${piId}`, {
      method: "DELETE",
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم فصل المكون" : "Removed from product" });
      await loadData();
    }
  };

  const handleQuickStatusChange = async (nextStatus: "ACTIVE" | "INACTIVE" | "ARCHIVED") => {
    const res = await fetch(`/api/v1/admin/products/${productId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم تغيير الحالة" : "Status updated" });
      await loadData();
    } else {
      pushToast({ variant: "error", title: json.message || "Error" });
    }
  };

  const handleHardDelete = async (typed: string, password: string) => {
    setDeletingProduct(true);
    setDeleteError(null);
    try {
      const res = await fetch(`/api/v1/admin/products/${productId}`, {
        method: "DELETE",
        headers: {
          "Content-Type": "application/json",
          "x-admin-password": password,
        },
        body: JSON.stringify({ typedConfirmation: typed }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم حذف المنتج" : "Product deleted" });
        router.push("/admin/products");
      } else {
        setDeleteError(json.message || "Failed to delete");
      }
    } finally {
      setDeletingProduct(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-6">
        <CardsSkeleton count={4} />
      </div>
    );
  }

  if (error || !product) {
    return (
      <ErrorState
        message={error || "Product not found"}
        retryLabel={t.common.retry}
        onRetry={loadData}
      />
    );
  }

  const allSlidersLocked =
    product.ingredients.length > 0 &&
    product.ingredients.every((pi) => pi.minQuantity === pi.maxQuantity);
  const stockShortageExists = product.ingredients.some(
    (pi) => pi.ingredientStock < pi.defaultQuantity
  );
  const primaryImageUrl =
    product.images.find((i) => i.isPrimary)?.imageUrl ||
    product.images[0]?.imageUrl ||
    product.imageUrl;

  return (
    <div className="space-y-6 pb-20">
      {/* Top Breadcrumb & Actions */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="space-y-1">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#6B6B6B] hover:text-[#111111]"
          >
            <ArrowLeft size={14} strokeWidth={1.75} />
            <span>{t.nav.items.products}</span>
          </Link>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="text-2xl font-extrabold text-[#111111]">
              {product.nameAr || product.nameEn}
            </h1>
            <StatusChip
              label={(t.statuses as Record<string, string>)[product.status] || product.status}
              tone={resolveOrderTone(product.status)}
            />
            {(!formState.nameAr.trim() || !formState.shortDescAr.trim()) && (
              <StatusChip label={t.statuses.NEEDS_ARABIC} tone="lowStock" />
            )}
          </div>
          <p className="text-xs text-[#6B6B6B]">
            {product.nameEn} {product.sku ? `· SKU: ${product.sku}` : ""} ·{" "}
            {formatEgpFromPiasters(livePricingCheck.minFinal, locale)} –{" "}
            {formatEgpFromPiasters(livePricingCheck.maxFinal, locale)}
          </p>
        </div>

        {canEdit && (
          <div className="flex flex-wrap items-center gap-2">
            {product.status === "ACTIVE" ? (
              <button
                type="button"
                onClick={() => handleQuickStatusChange("INACTIVE")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold min-h-[44px]"
              >
                <Power size={15} strokeWidth={1.75} />
                <span>{t.common.deactivate}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => handleQuickStatusChange("ACTIVE")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold min-h-[44px]"
              >
                <Power size={15} strokeWidth={1.75} />
                <span>{t.common.activate}</span>
              </button>
            )}

            {product.status !== "ARCHIVED" && (
              <button
                type="button"
                onClick={() => handleQuickStatusChange("ARCHIVED")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold min-h-[44px]"
              >
                <Archive size={15} strokeWidth={1.75} />
                <span>{t.common.archive}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => {
                setDeleteError(null);
                setDeleteOpen(true);
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#ED1C24] text-[#ED1C24] bg-white hover:bg-[#ED1C24]/5 text-xs font-semibold min-h-[44px]"
            >
              <Trash2 size={15} strokeWidth={1.75} />
              <span>{t.common.delete}</span>
            </button>
          </div>
        )}
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-[#E8E8E8] pb-3">
        {[
          { key: "details", label: isRtl ? "البيانات العامة" : "General Details", icon: FileText },
          {
            key: "gallery",
            label: isRtl
              ? `المعرض (${product.images.length})`
              : `Cloudinary Gallery (${product.images.length})`,
            icon: ImageIcon,
          },
          {
            key: "ingredients",
            label: isRtl
              ? `المكونات والمخزون (${product.ingredients.length})`
              : `Ingredients & Stock (${product.ingredients.length})`,
            icon: Wheat,
          },
          { key: "history", label: isRtl ? "السجل" : "History", icon: History },
        ].map((tab) => {
          const Icon = tab.icon;
          const isAct = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() =>
                setActiveTab(tab.key as "details" | "gallery" | "ingredients" | "history")
              }
              className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] text-xs font-bold min-h-[42px] transition-colors ${
                isAct
                  ? "bg-[#ED1C24] text-white"
                  : "bg-white border border-[#E8E8E8] text-[#111111] hover:bg-[#FAFAFA]"
              }`}
            >
              <Icon size={15} strokeWidth={1.75} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: BILINGUAL GENERAL DETAILS + LIVE RTL/LTR CARD PREVIEW */}
      {activeTab === "details" && (
        <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
          {/* Form Column */}
          <div className="xl:col-span-8 space-y-5">
            {livePricingCheck.belowCost && (
              <div className="bg-white border border-[#ED1C24] rounded-2xl p-4 flex items-start gap-3">
                <AlertTriangle size={18} strokeWidth={1.75} className="text-[#ED1C24] shrink-0 mt-0.5" />
                <div className="text-xs">
                  <p className="font-bold text-[#ED1C24]">
                    {isRtl
                      ? "تم حظر الحفظ: أقل سعر مسموح أقل من التكلفة"
                      : "Save blocked: minimum selling price is below cost floor"}
                  </p>
                  <p className="text-[#6B6B6B] mt-0.5">
                    {formatEgpFromPiasters(livePricingCheck.minFinal, locale)} {"<"}{" "}
                    {formatEgpFromPiasters(livePricingCheck.costFloor, locale)}
                  </p>
                </div>
              </div>
            )}

            {!livePricingCheck.belowCost && livePricingCheck.lowMargin && (
              <div className="bg-[#FFEB3B]/25 border border-[#FFEB3B] rounded-2xl p-4 flex items-start gap-3">
                <AlertTriangle size={18} strokeWidth={1.75} className="text-[#111111] shrink-0 mt-0.5" />
                <p className="text-xs font-semibold text-[#111111]">
                  {isRtl
                    ? `تنبيه هامش منخفض: الهامش عند أقل توليفة مكونات هو ${livePricingCheck.minMargin}% (أقل من 20%).`
                    : `Low margin warning: cheapest combination margin is ${livePricingCheck.minMargin}% (< 20%).`}
                </p>
              </div>
            )}

            <AdminCard className="space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Name (EN) *
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    onBlur={() => setTouchedFields((p) => ({ ...p, nameEn: true }))}
                    value={formState.nameEn}
                    onChange={(e) => setFormState({ ...formState, nameEn: e.target.value })}
                    className={`w-full px-3.5 py-2.5 border rounded-[10px] text-sm ${
                      touchedFields.nameEn && !formState.nameEn.trim()
                        ? "border-[#ED1C24]"
                        : "border-[#E8E8E8]"
                    }`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    الاسم بالعربية (AR)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    disabled={!canEdit}
                    value={formState.nameAr}
                    onChange={(e) => setFormState({ ...formState, nameAr: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Short Card Description (EN)
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={formState.shortDescEn}
                    onChange={(e) => setFormState({ ...formState, shortDescEn: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    الوصف المختصر للبطاقة (AR)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    disabled={!canEdit}
                    value={formState.shortDescAr}
                    onChange={(e) => setFormState({ ...formState, shortDescAr: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Long Description (EN)
                  </label>
                  <textarea
                    rows={3}
                    disabled={!canEdit}
                    value={formState.longDescEn}
                    onChange={(e) => setFormState({ ...formState, longDescEn: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    الوصف الكامل (AR)
                  </label>
                  <textarea
                    rows={3}
                    dir="rtl"
                    disabled={!canEdit}
                    value={formState.longDescAr}
                    onChange={(e) => setFormState({ ...formState, longDescAr: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    SEO Slug (EN)
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={formState.slugEn}
                    onChange={(e) => setFormState({ ...formState, slugEn: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    SEO Slug (AR)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    disabled={!canEdit}
                    value={formState.slugAr}
                    onChange={(e) => setFormState({ ...formState, slugAr: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>
            </AdminCard>

            <AdminCard className="space-y-5">
              <h3 className="text-sm font-bold text-[#111111]">
                {isRtl ? "التسعير والتكلفة والخصومات" : "Pricing, Cost Floor & Discounts"}
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "السعر الأساسي (ج.م) *" : "Base Price (EGP) *"}
                  </label>
                  <input
                    type="number"
                    step="0.25"
                    min="0"
                    disabled={!canEdit}
                    value={formState.basePrice}
                    onChange={(e) => setFormState({ ...formState, basePrice: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "نوع الخصم" : "Discount Type"}
                  </label>
                  <select
                    disabled={!canEdit}
                    value={formState.discountType}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        discountType: e.target.value as "NONE" | "PERCENTAGE" | "FIXED",
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                  >
                    <option value="NONE">None</option>
                    <option value="PERCENTAGE">Percentage (%)</option>
                    <option value="FIXED">Fixed Amount (EGP)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "قيمة الخصم" : "Discount Value"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    disabled={!canEdit || formState.discountType === "NONE"}
                    value={formState.discountValue}
                    onChange={(e) => setFormState({ ...formState, discountValue: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "تكلفة الوحدة الداخلية (ج.م)" : "Cost Per Unit (EGP)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.25"
                    disabled={!canEdit}
                    value={formState.costPerUnitEgp}
                    onChange={(e) => setFormState({ ...formState, costPerUnitEgp: e.target.value })}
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
                    disabled={!canEdit}
                    value={formState.packagingCostEgp}
                    onChange={(e) =>
                      setFormState({ ...formState, packagingCostEgp: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    SKU
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={formState.sku}
                    onChange={(e) => setFormState({ ...formState, sku: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "القسم" : "Category"}
                  </label>
                  <select
                    disabled={!canEdit}
                    value={formState.categoryId}
                    onChange={(e) => setFormState({ ...formState, categoryId: e.target.value })}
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
                    {isRtl ? "التحضير (دقيقة)" : "Prep Time (mins)"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    disabled={!canEdit}
                    value={formState.prepTime}
                    onChange={(e) => setFormState({ ...formState, prepTime: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "يكفي لـ" : "Servings"}
                  </label>
                  <input
                    type="number"
                    min="1"
                    disabled={!canEdit}
                    value={formState.servingsDefault}
                    onChange={(e) =>
                      setFormState({ ...formState, servingsDefault: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "السعرات (اختياري)" : "Calories (optional)"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    disabled={!canEdit}
                    value={formState.calories}
                    onChange={(e) => setFormState({ ...formState, calories: e.target.value })}
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "مسببات الحساسية (مفصولة بفاصلة)" : "Allergens (comma-separated)"}
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={formState.allergens}
                    onChange={(e) => setFormState({ ...formState, allergens: e.target.value })}
                    placeholder="Gluten, Dairy"
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "الوسوم (حار، نباتي)" : "Tags (comma-separated)"}
                  </label>
                  <input
                    type="text"
                    disabled={!canEdit}
                    value={formState.tags}
                    onChange={(e) => setFormState({ ...formState, tags: e.target.value })}
                    placeholder="حار, نباتي"
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "الظهور في المنيو" : "Menu Visibility"}
                  </label>
                  <select
                    disabled={!canEdit}
                    value={formState.visibility}
                    onChange={(e) =>
                      setFormState({
                        ...formState,
                        visibility: e.target.value as "VISIBLE" | "HIDDEN",
                      })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                  >
                    <option value="VISIBLE">{isRtl ? "ظاهر في المنيو" : "Visible on menu"}</option>
                    <option value="HIDDEN">{isRtl ? "مخفي" : "Hidden"}</option>
                  </select>
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Recipe Video URL (YouTube)
                  </label>
                  <input
                    type="url"
                    disabled={!canEdit}
                    value={formState.recipeVideoUrl}
                    onChange={(e) =>
                      setFormState({ ...formState, recipeVideoUrl: e.target.value })
                    }
                    className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
              </div>

              {canEdit && (
                <div className="flex justify-end pt-2 border-t border-[#E8E8E8]">
                  <button
                    type="button"
                    disabled={saving || livePricingCheck.belowCost}
                    onClick={handleSaveDetails}
                    className="px-5 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] disabled:opacity-50 min-h-[44px]"
                  >
                    {saving ? t.common.saving : t.common.save}
                  </button>
                </div>
              )}
            </AdminCard>
          </div>

          {/* Right Column: Live RTL/LTR Storefront Card & Slider Preview */}
          <div className="xl:col-span-4 space-y-4">
            <AdminCard className="space-y-4">
              <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
                <h3 className="text-sm font-bold text-[#111111]">
                  {isRtl ? "معاينة بطاقة المتجر المباشرة" : "Live Storefront Card Preview"}
                </h3>
                <div className="flex rounded-[8px] border border-[#E8E8E8] overflow-hidden text-xs font-bold">
                  <button
                    type="button"
                    onClick={() => setPreviewLang("ar")}
                    className={`px-2.5 py-1 ${
                      previewLang === "ar" ? "bg-[#ED1C24] text-white" : "bg-white text-[#111111]"
                    }`}
                  >
                    AR
                  </button>
                  <button
                    type="button"
                    onClick={() => setPreviewLang("en")}
                    className={`px-2.5 py-1 ${
                      previewLang === "en" ? "bg-[#ED1C24] text-white" : "bg-white text-[#111111]"
                    }`}
                  >
                    EN
                  </button>
                </div>
              </div>

              {/* Card Container mimicking Menu Card + Slider */}
              <div
                dir={previewLang === "ar" ? "rtl" : "ltr"}
                className="border border-[#E8E8E8] rounded-2xl p-3 bg-white space-y-3"
              >
                <div className="relative w-full aspect-[4/3] min-h-[180px] rounded-[12px] overflow-hidden bg-[#FFEB3B] flex items-center justify-center">
                  {primaryImageUrl ? (
                    <Image
                      src={optimizeCloudinaryImage(primaryImageUrl, 800)}
                      alt={formState.nameAr || formState.nameEn}
                      fill
                      sizes="360px"
                      className="object-cover"
                    />
                  ) : (
                    <span className="text-lg font-extrabold text-[#111111] px-4 text-center">
                      {previewLang === "ar"
                        ? formState.nameAr || formState.nameEn
                        : formState.nameEn}
                    </span>
                  )}
                  {formState.discountType !== "NONE" && Number(formState.discountValue) > 0 && (
                    <span className="absolute top-2.5 start-2.5 px-2.5 py-1 rounded-full bg-[#ED1C24] text-white text-[11px] font-bold">
                      {formState.discountType === "PERCENTAGE"
                        ? `-${formState.discountValue}%`
                        : `-${formState.discountValue} ${previewLang === "ar" ? "ج.م" : "EGP"}`}
                    </span>
                  )}
                </div>

                <div>
                  <h4 className="text-base font-extrabold text-[#111111]">
                    {previewLang === "ar"
                      ? formState.nameAr || formState.nameEn
                      : formState.nameEn}
                  </h4>
                  <p className="text-xs text-[#6B6B6B] line-clamp-2 mt-0.5">
                    {previewLang === "ar"
                      ? formState.shortDescAr || formState.shortDescEn || "—"
                      : formState.shortDescEn || "—"}
                  </p>
                </div>

                <div className="flex items-baseline gap-2">
                  <span dir="ltr" className="text-lg font-extrabold text-[#111111] tabular-nums">
                    {formatEgpFromPiasters(livePricingCheck.defaultFinal, previewLang)}
                  </span>
                  {formState.discountType !== "NONE" &&
                    Number(formState.discountValue) > 0 && (
                      <span dir="ltr" className="text-xs text-[#ED1C24] line-through tabular-nums">
                        {formatEgpFromPiasters(
                          Math.round((Number(formState.basePrice) || 0) * 100),
                          previewLang
                        )}
                      </span>
                    )}
                </div>

                {product.ingredients.length > 0 && (
                  <div className="pt-2 border-t border-[#E8E8E8] divide-y divide-[#E8E8E8]">
                    {product.ingredients.map((pi) => (
                      <IngredientSlider
                        key={pi.id}
                        readOnly
                        locale={previewLang}
                        value={pi.defaultQuantity}
                        ingredient={{
                          id: pi.ingredientId,
                          name: pi.ingredientName,
                          nameAr: pi.ingredientNameAr,
                          unit: pi.unitLabelEn,
                          unitLabelAr: pi.unitLabelAr,
                          defaultQuantity: pi.defaultQuantity,
                          minQuantity: pi.minQuantity,
                          maxQuantity: pi.maxQuantity,
                          step: pi.step,
                          unitPricePiasters: pi.unitPricePiasters,
                          stockQuantity: pi.ingredientStock,
                          isActive: pi.isActive,
                        }}
                      />
                    ))}
                  </div>
                )}
              </div>
            </AdminCard>
          </div>
        </div>
      )}

      {/* TAB 2: CLOUDINARY GALLERY */}
      {activeTab === "gallery" && (
        <div className="space-y-5">
          {canEdit && (
            <AdminCard className="space-y-4">
              <h3 className="text-sm font-bold text-[#111111]">
                {isRtl ? "رفع صورة جديدة إلى Cloudinary" : "Upload New Product Image"}
              </h3>
              <p className="text-xs text-[#6B6B6B]">
                {isRtl
                  ? "الحد الأدنى الإلزامي 800x600 بكسل (الموصى به 1200x900) وبحجم أقصى 5MB بعد التحسين."
                  : "Minimum 800x600 px (recommended 1200x900 px). Optimised images over 5MB are rejected."}
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    Alt Text (EN)
                  </label>
                  <input
                    type="text"
                    value={uploadAltEn}
                    onChange={(e) => setUploadAltEn(e.target.value)}
                    placeholder={formState.nameEn}
                    className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    النص البديل (AR)
                  </label>
                  <input
                    type="text"
                    dir="rtl"
                    value={uploadAltAr}
                    onChange={(e) => setUploadAltAr(e.target.value)}
                    placeholder={formState.nameAr || formState.nameEn}
                    className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-sm"
                  />
                </div>
                <div className="flex items-center justify-between gap-3">
                  <label className="inline-flex items-center gap-2 text-xs font-semibold text-[#111111]">
                    <input
                      type="checkbox"
                      checked={uploadIsPrimary}
                      onChange={(e) => setUploadIsPrimary(e.target.checked)}
                    />
                    <span>{isRtl ? "تعيين كصورة رئيسية" : "Set primary"}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-xs font-semibold rounded-[10px] cursor-pointer min-h-[42px]">
                    <Upload size={15} strokeWidth={1.75} />
                    <span>{uploadingImage ? "..." : isRtl ? "اختر صورة" : "Select Image"}</span>
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleUploadImage}
                      disabled={uploadingImage}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>
            </AdminCard>
          )}

          {product.images.length === 0 ? (
            <EmptyState
              icon={<ImageIcon size={20} strokeWidth={1.75} />}
              title={isRtl ? "لا توجد صور مرفوعة بعد" : "No gallery images yet"}
              description={
                isRtl
                  ? "ارفع أول صورة عالية الجودة لتظهر في بطاقة المنيو بنسبة 4:3."
                  : "Upload a primary 4:3 meal kit photo above."
              }
            />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {product.images.map((img, idx) => (
                <AdminCard
                  key={img.id}
                  className="p-4 space-y-3"
                >
                  <div
                    draggable={canEdit}
                    onDragStart={() => setDragImageId(img.id)}
                    onDragOver={(e) => e.preventDefault()}
                    onDrop={() => handleImageOrderSwap(img.id)}
                    className="relative aspect-[4/3] w-full rounded-[12px] overflow-hidden border border-[#E8E8E8] bg-[#FAFAFA] cursor-move"
                  >
                    <Image
                      src={optimizeCloudinaryImage(img.imageUrl, 800)}
                      alt={img.altAr || img.altEn || product.name}
                      fill
                      sizes="400px"
                      className="object-cover"
                    />
                    {(img.isPrimary || idx === 0) && (
                      <span className="absolute top-2 start-2 px-2.5 py-0.5 rounded-full bg-[#ED1C24] text-white text-[10px] font-bold uppercase">
                        {isRtl ? "الصورة الرئيسية" : "Primary Image"}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between text-xs text-[#6B6B6B]">
                    <span dir="ltr" className="tabular-nums">
                      {img.width && img.height ? `${img.width}×${img.height}px` : "—"}
                      {img.bytes ? ` · ${(img.bytes / 1024).toFixed(0)}KB` : ""}
                    </span>
                    {img.dominantColor && (
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-3.5 h-3.5 rounded-full border border-[#E8E8E8]"
                          style={{ backgroundColor: img.dominantColor }}
                        />
                        <span dir="ltr">{img.dominantColor}</span>
                      </span>
                    )}
                  </div>

                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="Alt (EN)"
                      value={img.altEn || ""}
                      onChange={(e) =>
                        setProduct((prev) =>
                          prev
                            ? {
                                ...prev,
                                images: prev.images.map((x) =>
                                  x.id === img.id ? { ...x, altEn: e.target.value } : x
                                ),
                              }
                            : prev
                        )
                      }
                      className="w-full px-2.5 py-1.5 border border-[#E8E8E8] rounded-[8px] text-xs"
                    />
                    <input
                      type="text"
                      dir="rtl"
                      placeholder="النص البديل (AR)"
                      value={img.altAr || ""}
                      onChange={(e) =>
                        setProduct((prev) =>
                          prev
                            ? {
                                ...prev,
                                images: prev.images.map((x) =>
                                  x.id === img.id ? { ...x, altAr: e.target.value } : x
                                ),
                              }
                            : prev
                        )
                      }
                      className="w-full px-2.5 py-1.5 border border-[#E8E8E8] rounded-[8px] text-xs"
                    />
                  </div>

                  {canEdit && (
                    <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#E8E8E8]">
                      <div className="flex items-center gap-1.5">
                        {!img.isPrimary && (
                          <button
                            type="button"
                            onClick={() => handleSetPrimary(img.id)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] text-xs font-semibold hover:bg-[#FAFAFA]"
                          >
                            <Star size={13} strokeWidth={1.75} />
                            <span>{isRtl ? "رئيسية" : "Set Primary"}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={() => handleSaveAlt(img)}
                          className="px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] text-xs font-semibold hover:bg-[#FAFAFA]"
                        >
                          {isRtl ? "حفظ الوصف" : "Save Alt"}
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => setReAuthDeleteImgId(img.id)}
                        className="p-1.5 rounded-[8px] border border-[#E8E8E8] text-[#ED1C24] hover:border-[#ED1C24]"
                        aria-label={t.common.delete}
                      >
                        <Trash2 size={14} strokeWidth={1.75} />
                      </button>
                    </div>
                  )}
                </AdminCard>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 3: INGREDIENTS & STOCK */}
      {activeTab === "ingredients" && (
        <div className="space-y-5">
          {product.ingredients.length === 0 && (
            <div className="bg-[#FFEB3B]/25 border border-[#FFEB3B] rounded-2xl p-4 flex items-center gap-3">
              <AlertTriangle size={18} strokeWidth={1.75} />
              <span className="text-xs font-semibold">
                {isRtl
                  ? "تنبيه: لا توجد مكونات مرتبطة بهذا المنتج بعد."
                  : "Warning: this product currently has zero ingredients attached."}
              </span>
            </div>
          )}

          {allSlidersLocked && (
            <div className="bg-[#FFEB3B]/25 border border-[#FFEB3B] rounded-2xl p-4 flex items-center gap-3">
              <AlertTriangle size={18} strokeWidth={1.75} />
              <span className="text-xs font-semibold">
                {isRtl
                  ? "تنبيه: كل المكونات فيها الحد الأدنى = الحد الأقصى، لذلك شريط السحب لن يتغير للعميل."
                  : "Warning: every ingredient has min = max so customer sliders will be locked."}
              </span>
            </div>
          )}

          {stockShortageExists && (
            <div className="bg-white border border-[#ED1C24] rounded-2xl p-4 flex items-center gap-3">
              <AlertTriangle size={18} strokeWidth={1.75} className="text-[#ED1C24]" />
              <span className="text-xs font-semibold text-[#ED1C24]">
                {isRtl
                  ? "تحذير: مخزون بعض المكونات لا يغطي الكمية الافتراضية."
                  : "Stock warning: current inventory for one or more ingredients is below its default quantity."}
              </span>
            </div>
          )}

          {canEdit && (
            <AdminCard>
              <form
                onSubmit={handleAttachIngredient}
                className="grid grid-cols-1 sm:grid-cols-6 gap-3 items-end"
              >
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "إضافة مكون" : "Attach Ingredient"}
                  </label>
                  <select
                    value={attachForm.ingredientId}
                    onChange={(e) =>
                      setAttachForm({ ...attachForm, ingredientId: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                  >
                    {allIngredients.map((ing) => (
                      <option key={ing.id} value={ing.id}>
                        {isRtl && ing.nameAr ? ing.nameAr : ing.nameEn} (
                        {formatEgpFromPiasters(ing.unitPricePiasters, locale)}/{ing.unitLabelEn})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "الافتراضي" : "Default"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={attachForm.defaultQuantity}
                    onChange={(e) =>
                      setAttachForm({ ...attachForm, defaultQuantity: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "الأدنى" : "Min"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={attachForm.minQuantity}
                    onChange={(e) =>
                      setAttachForm({ ...attachForm, minQuantity: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "الأقصى" : "Max"}
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.5"
                    value={attachForm.maxQuantity}
                    onChange={(e) =>
                      setAttachForm({ ...attachForm, maxQuantity: e.target.value })
                    }
                    className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm tabular-nums"
                  />
                </div>
                <div>
                  <button
                    type="submit"
                    disabled={attaching}
                    className="w-full h-10 inline-flex items-center justify-center gap-1.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-xs font-semibold rounded-[10px]"
                  >
                    <Plus size={15} strokeWidth={1.75} />
                    <span>{isRtl ? "ربط" : "Attach"}</span>
                  </button>
                </div>
              </form>
            </AdminCard>
          )}

          {product.ingredients.length > 0 && (
            <AdminCard noPadding className="overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-start border-collapse text-[13px]">
                  <thead>
                    <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                      <th className="px-3 py-3 w-12"></th>
                      <th className="px-3 py-3 text-start">{isRtl ? "المكون" : "Ingredient"}</th>
                      <th className="px-3 py-3 text-start">{isRtl ? "سعر الوحدة" : "Unit Price"}</th>
                      <th className="px-3 py-3 text-start">{isRtl ? "افتراضي" : "Default"}</th>
                      <th className="px-3 py-3 text-start">{isRtl ? "أدنى" : "Min"}</th>
                      <th className="px-3 py-3 text-start">{isRtl ? "أقصى" : "Max"}</th>
                      <th className="px-3 py-3 text-start">{isRtl ? "خطوة" : "Step"}</th>
                      <th className="px-3 py-3 text-start">{isRtl ? "فرق السعر" : "Min / Max Δ"}</th>
                      <th className="px-3 py-3 text-end">{t.common.actions}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#E8E8E8]">
                    {product.ingredients.map((pi, idx) => {
                      const edit = piEdits[pi.id] || {
                        defaultQuantity: String(pi.defaultQuantity),
                        minQuantity: String(pi.minQuantity),
                        maxQuantity: String(pi.maxQuantity),
                        step: String(pi.step),
                      };
                      const stockShort = pi.ingredientStock < pi.defaultQuantity;
                      return (
                        <tr
                          key={pi.id}
                          draggable={canEdit}
                          onDragStart={() => setDragPiId(pi.id)}
                          onDragOver={(e) => e.preventDefault()}
                          onDrop={() => {
                            if (dragPiId) handleReorderIngredient(dragPiId, pi.id);
                            setDragPiId(null);
                          }}
                        >
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-1">
                              <GripVertical size={15} strokeWidth={1.75} className="text-[#6B6B6B] cursor-grab" />
                              {canEdit && (
                                <div className="flex flex-col">
                                  <button
                                    type="button"
                                    disabled={idx === 0}
                                    onClick={() => handleMoveIngredientStep(idx, -1)}
                                    className="text-[#6B6B6B] hover:text-[#111111] disabled:opacity-30"
                                  >
                                    <ArrowUp size={12} strokeWidth={1.75} />
                                  </button>
                                  <button
                                    type="button"
                                    disabled={idx === product.ingredients.length - 1}
                                    onClick={() => handleMoveIngredientStep(idx, 1)}
                                    className="text-[#6B6B6B] hover:text-[#111111] disabled:opacity-30"
                                  >
                                    <ArrowDown size={12} strokeWidth={1.75} />
                                  </button>
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <p className="font-bold text-[#111111]">
                              {pi.ingredientNameAr || pi.ingredientName}
                            </p>
                            <p className="text-xs text-[#6B6B6B]">
                              {pi.unitLabelAr || pi.unitLabelEn} · Stock:{" "}
                              <span className={stockShort ? "text-[#ED1C24] font-bold" : ""}>
                                {pi.ingredientStock}
                              </span>
                            </p>
                          </td>
                          <td className="px-3 py-3 font-bold tabular-nums text-[#6B6B6B]">
                            {formatEgpFromPiasters(pi.unitPricePiasters, locale)}
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              step="0.5"
                              disabled={!canEdit}
                              value={edit.defaultQuantity}
                              onChange={(e) =>
                                setPiEdits((p) => ({
                                  ...p,
                                  [pi.id]: { ...edit, defaultQuantity: e.target.value },
                                }))
                              }
                              className="w-16 px-2 py-1 border border-[#E8E8E8] rounded-[8px] tabular-nums"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              step="0.5"
                              disabled={!canEdit}
                              value={edit.minQuantity}
                              onChange={(e) =>
                                setPiEdits((p) => ({
                                  ...p,
                                  [pi.id]: { ...edit, minQuantity: e.target.value },
                                }))
                              }
                              className="w-16 px-2 py-1 border border-[#E8E8E8] rounded-[8px] tabular-nums"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              step="0.5"
                              disabled={!canEdit}
                              value={edit.maxQuantity}
                              onChange={(e) =>
                                setPiEdits((p) => ({
                                  ...p,
                                  [pi.id]: { ...edit, maxQuantity: e.target.value },
                                }))
                              }
                              className="w-16 px-2 py-1 border border-[#E8E8E8] rounded-[8px] tabular-nums"
                            />
                          </td>
                          <td className="px-3 py-3">
                            <input
                              type="number"
                              step="0.5"
                              min="0.1"
                              disabled={!canEdit}
                              value={edit.step}
                              onChange={(e) =>
                                setPiEdits((p) => ({
                                  ...p,
                                  [pi.id]: { ...edit, step: e.target.value },
                                }))
                              }
                              className="w-16 px-2 py-1 border border-[#E8E8E8] rounded-[8px] tabular-nums"
                            />
                          </td>
                          <td dir="ltr" className="px-3 py-3 text-xs tabular-nums whitespace-nowrap">
                            <span>{formatEgpFromPiasters(pi.deltaAtMinPiasters, locale)}</span>
                            <span className="mx-1 text-[#6B6B6B]">/</span>
                            <span>+{formatEgpFromPiasters(pi.deltaAtMaxPiasters, locale)}</span>
                          </td>
                          <td className="px-3 py-3 text-end whitespace-nowrap">
                            {canEdit && (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleUpdateIngredientRow(pi.id)}
                                  className="px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] text-xs font-semibold hover:bg-[#FAFAFA]"
                                >
                                  {t.common.save}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDetachIngredient(pi.id)}
                                  className="p-1.5 rounded-[8px] border border-[#E8E8E8] text-[#ED1C24] hover:border-[#ED1C24]"
                                  title={isRtl ? "إزالة من المنتج" : "Detach from product"}
                                >
                                  <Trash2 size={14} strokeWidth={1.75} />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </AdminCard>
          )}
        </div>
      )}

      {/* TAB 4: HISTORY */}
      {activeTab === "history" && (
        <EntityHistoryPanel entityType="PRODUCT" entityId={product.id} />
      )}

      {/* Unsaved Save Bar */}
      <UnsavedChangesBar
        visible={canEdit && isDirty && activeTab === "details"}
        label={t.common.unsavedChanges}
        saveLabel={t.common.save}
        discardLabel={t.common.cancel}
        saving={saving}
        onSave={handleSaveDetails}
        onDiscard={loadData}
      />

      {/* Image Delete Password Modal */}
      <AdminReAuthModal
        isOpen={Boolean(reAuthDeleteImgId)}
        title={isRtl ? "تأكيد حذف الصورة" : "Confirm Image Deletion"}
        actionDescription={
          isRtl
            ? "أدخل كلمة المرور لحذف الصورة نهائياً من Cloudinary."
            : "Enter your admin password to permanently delete this product image."
        }
        onClose={() => setReAuthDeleteImgId(null)}
        onConfirm={handleConfirmDeleteImage}
      />

      {/* Product Typed Delete / Archive Guard Modal */}
      <TypedDeleteModal
        isOpen={deleteOpen}
        onClose={() => setDeleteOpen(false)}
        locale={locale}
        entityName={product.name}
        entityTypeLabel={isRtl ? "المنتج" : "Product"}
        expectedConfirmation={product.name}
        blocked={!product.deleteGuard.allowed}
        blockedReasonEn={product.deleteGuard.reasonEn}
        blockedReasonAr={product.deleteGuard.reasonAr}
        removedItemsSummary={[
          `${isRtl ? "المنتج:" : "Product:"} ${product.name}`,
          `${product.images.length} ${isRtl ? "صورة من Cloudinary" : "Cloudinary images"}`,
          `${product.ingredients.length} ${isRtl ? "روابط مكونات" : "product-ingredient links"}`,
        ]}
        loading={deletingProduct}
        error={deleteError}
        onArchive={async () => {
          await handleQuickStatusChange("ARCHIVED");
          setDeleteOpen(false);
        }}
        onHardDelete={handleHardDelete}
      />
    </div>
  );
}
