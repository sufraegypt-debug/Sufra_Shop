import { prisma } from "@/lib/db/prisma";
import {
  DiscountType,
  ProductVisibility,
  RecordStatus,
  StockMovementReason,
  type Prisma,
} from "@prisma/client";
import {
  calculateProductPrices,
  invalidateProductsCache,
} from "@/lib/modules/products/productService";
import {
  uploadImageToCloudinary,
  deleteImageFromCloudinary,
} from "@/lib/modules/products/cloudinaryService";
import {
  evaluateProductPriceRangeAndGuardrails,
  type ProductPricingConfig,
} from "@/lib/modules/pricing/pricingService";
import { logAdminAudit } from "@/lib/modules/admin/auditService";

export interface AdminActor {
  userId: string;
  fullName: string;
  email: string;
  req?: Request;
}

function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\u0600-\u06FF-]+/g, "")
    .replace(/--+/g, "-");
}

function buildProductConfig(
  basePricePiasters: number,
  discountType: DiscountType,
  discountValue: number,
  costPerUnitPiasters: number,
  packagingCostPiasters: number,
  ingredients: Array<{
    ingredientId: string;
    ingredient: {
      name: string;
      nameEn: string | null;
      nameAr: string | null;
      unit: string;
      unitLabelEn: string | null;
      unitLabelAr: string | null;
      unitPricePiasters: number;
      stockQuantity: Prisma.Decimal;
      isActive: boolean;
    };
    defaultQuantity: Prisma.Decimal;
    minQuantity: Prisma.Decimal;
    maxQuantity: Prisma.Decimal;
    step: Prisma.Decimal;
  }>
): ProductPricingConfig {
  return {
    basePricePiasters,
    discountType,
    discountValue,
    costPerUnitPiasters,
    packagingCostPiasters,
    ingredients: ingredients.map((pi) => ({
      ingredientId: pi.ingredientId,
      nameEn: pi.ingredient.nameEn || pi.ingredient.name,
      nameAr: pi.ingredient.nameAr || pi.ingredient.name,
      unitLabelEn: pi.ingredient.unitLabelEn || pi.ingredient.unit,
      unitLabelAr: pi.ingredient.unitLabelAr || pi.ingredient.unit,
      unitPricePiasters: pi.ingredient.unitPricePiasters,
      defaultQuantity: Number(pi.defaultQuantity),
      minQuantity: Number(pi.minQuantity),
      maxQuantity: Number(pi.maxQuantity),
      step: Number(pi.step) || 1,
      stockQuantity: Number(pi.ingredient.stockQuantity),
      isActive: pi.ingredient.isActive,
    })),
  };
}

// ---------------------------------------------------------------------------
// Delete eligibility pure helpers (also tested directly in unit tests)
// ---------------------------------------------------------------------------
export interface ProductDeleteReferenceCounts {
  orderLinesCount: number;
  walletRefsCount: number;
}

export function evaluateProductHardDeleteGuard(refs: ProductDeleteReferenceCounts): {
  allowed: boolean;
  reasonEn: string | null;
  reasonAr: string | null;
} {
  if (refs.orderLinesCount > 0) {
    return {
      allowed: false,
      reasonEn: `Appears in ${refs.orderLinesCount} order${refs.orderLinesCount === 1 ? "" : "s"}`,
      reasonAr: `بيظهر في ${refs.orderLinesCount} أوردر`,
    };
  }
  if (refs.walletRefsCount > 0) {
    return {
      allowed: false,
      reasonEn: `Referenced by ${refs.walletRefsCount} wallet or promo records`,
      reasonAr: `مرتبط بـ ${refs.walletRefsCount} عمليات محفظة أو عروض`,
    };
  }
  return { allowed: true, reasonEn: null, reasonAr: null };
}

export interface IngredientDeleteReferenceCounts {
  attachedProducts: Array<{ id: string; name: string }>;
  orderLinesCount: number;
}

export function evaluateIngredientHardDeleteGuard(refs: IngredientDeleteReferenceCounts): {
  allowed: boolean;
  reasonEn: string | null;
  reasonAr: string | null;
} {
  if (refs.attachedProducts.length > 0 || refs.orderLinesCount > 0) {
    const names = refs.attachedProducts.map((p) => p.name).join(", ");
    return {
      allowed: false,
      reasonEn: `Used in ${refs.attachedProducts.length} product(s)${names ? ` (${names})` : ""} and ${refs.orderLinesCount} order line(s)`,
      reasonAr: `مستخدم في ${refs.attachedProducts.length} منتج و ${refs.orderLinesCount} بند طلب`,
    };
  }
  return { allowed: true, reasonEn: null, reasonAr: null };
}

// ---------------------------------------------------------------------------
// Extended Product Queries & Mutations
// ---------------------------------------------------------------------------
export interface ExtendedProductsFilter {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  status?: RecordStatus | "ALL";
  missingArabic?: boolean;
  missingImage?: boolean;
  lowMargin?: boolean;
  sortBy?: "createdAt" | "updatedAt" | "basePrice" | "name";
  sortDir?: "asc" | "desc";
}

export async function listCatalogueProducts(filter: ExtendedProductsFilter = {}) {
  const page = Math.max(1, filter.page || 1);
  const limit = Math.max(1, Math.min(50, filter.limit || 25));

  const where: Prisma.ProductWhereInput = {
    status: filter.status && filter.status !== "ALL"
      ? filter.status
      : { not: RecordStatus.DELETED },
  };

  if (filter.categoryId) where.categoryId = filter.categoryId;
  if (filter.missingArabic) {
    where.OR = [{ nameAr: null }, { nameAr: "" }];
  }
  if (filter.missingImage) {
    where.AND = [
      { OR: [{ imageUrl: null }, { imageUrl: "" }] },
      { images: { none: {} } },
    ];
  }
  if (filter.search && filter.search.trim()) {
    const q = filter.search.trim();
    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : []),
      {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { nameAr: { contains: q, mode: "insensitive" } },
          { sku: { contains: q, mode: "insensitive" } },
          { slug: { contains: q, mode: "insensitive" } },
        ],
      },
    ];
  }

  const orderBy: Prisma.ProductOrderByWithRelationInput =
    filter.sortBy === "basePrice"
      ? { basePricePiasters: filter.sortDir || "desc" }
      : filter.sortBy === "name"
      ? { name: filter.sortDir || "asc" }
      : filter.sortBy === "updatedAt"
      ? { updatedAt: filter.sortDir || "desc" }
      : { createdAt: filter.sortDir || "desc" };

  const allProducts = await prisma.product.findMany({
    where,
    orderBy,
    include: {
      category: { select: { id: true, name: true, nameAr: true, slug: true } },
      updatedBy: { select: { id: true, fullName: true, email: true } },
      images: { orderBy: { displayOrder: "asc" } },
      ingredients: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        include: { ingredient: true },
      },
      _count: { select: { orderItems: true } },
    },
  });

  const enriched = allProducts.map((p) => {
    const basePiasters =
      p.basePricePiasters > 0 ? p.basePricePiasters : Math.round(Number(p.basePrice) * 100);
    const guard = evaluateProductPriceRangeAndGuardrails(
      buildProductConfig(
        basePiasters,
        p.discountType,
        Number(p.discountValue),
        p.costPerUnitPiasters,
        p.packagingCostPiasters,
        p.ingredients
      )
    );

    const missingArabic = !p.nameAr || !p.shortDescAr || !p.longDescAr;
    const outOfStock = p.ingredients.some(
      (pi) => Number(pi.ingredient.stockQuantity) < Number(pi.defaultQuantity)
    );
    const lowStock = p.ingredients.some(
      (pi) => Number(pi.ingredient.stockQuantity) <= Number(pi.ingredient.lowStockThreshold)
    );

    return {
      id: p.id,
      sku: p.sku,
      name: p.name,
      nameEn: p.nameEn || p.name,
      nameAr: p.nameAr,
      slug: p.slug,
      slugEn: p.slugEn || p.slug,
      slugAr: p.slugAr,
      category: p.category,
      imageUrl: p.imageUrl || p.images[0]?.imageUrl || null,
      basePrice: Number(p.basePrice),
      basePricePiasters: basePiasters,
      discountType: p.discountType,
      discountValue: Number(p.discountValue),
      discountedPrice: Number(p.discountedPrice),
      minPricePiasters: guard.minPricePiasters,
      maxPricePiasters: guard.maxPricePiasters,
      marginPercent: guard.defaultMarginPercent,
      lowMarginWarning: guard.lowMarginWarning,
      belowCostBlocked: guard.belowCostBlocked,
      missingArabic,
      hasImage: Boolean(p.imageUrl || p.images.length > 0),
      stockState: outOfStock ? "OUT_OF_STOCK" : lowStock ? "LOW_STOCK" : "IN_STOCK",
      status: p.status,
      visibility: p.visibility,
      isActive: p.isActive,
      imagesCount: p.images.length,
      ingredientsCount: p.ingredients.length,
      ordersCount: p._count.orderItems,
      updatedAt: p.updatedAt,
      updatedBy: p.updatedBy,
    };
  });

  const filtered = filter.lowMargin
    ? enriched.filter((item) => item.lowMarginWarning || item.belowCostBlocked)
    : enriched;

  const totalCount = filtered.length;
  const skip = (page - 1) * limit;
  const paged = filtered.slice(skip, skip + limit);

  // Summary counters across non-deleted catalogue
  const summaryCounts = {
    total: enriched.length,
    active: enriched.filter((x) => x.status === "ACTIVE").length,
    inactive: enriched.filter((x) => x.status === "INACTIVE").length,
    archived: enriched.filter((x) => x.status === "ARCHIVED").length,
    missingArabic: enriched.filter((x) => x.missingArabic).length,
    missingImage: enriched.filter((x) => !x.hasImage).length,
    lowMargin: enriched.filter((x) => x.lowMarginWarning || x.belowCostBlocked).length,
  };

  return {
    items: paged,
    summary: summaryCounts,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
  };
}

export async function getExtendedAdminProductById(id: string) {
  const p = await prisma.product.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true, nameAr: true, slug: true } },
      updatedBy: { select: { id: true, fullName: true, email: true } },
      images: { orderBy: { displayOrder: "asc" } },
      ingredients: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        include: { ingredient: true },
      },
      _count: { select: { orderItems: true } },
    },
  });

  if (!p) return null;

  const basePiasters =
    p.basePricePiasters > 0 ? p.basePricePiasters : Math.round(Number(p.basePrice) * 100);
  const pricingConfig = buildProductConfig(
    basePiasters,
    p.discountType,
    Number(p.discountValue),
    p.costPerUnitPiasters,
    p.packagingCostPiasters,
    p.ingredients
  );
  const guardrails = evaluateProductPriceRangeAndGuardrails(pricingConfig);

  const deleteGuard = evaluateProductHardDeleteGuard({
    orderLinesCount: p._count.orderItems,
    walletRefsCount: 0,
  });

  return {
    id: p.id,
    categoryId: p.categoryId,
    category: p.category,
    sku: p.sku,
    name: p.name,
    nameEn: p.nameEn || p.name,
    nameAr: p.nameAr,
    slug: p.slug,
    slugEn: p.slugEn || p.slug,
    slugAr: p.slugAr,
    description: p.description,
    shortDescription: p.shortDescription,
    shortDescEn: p.shortDescEn || p.shortDescription,
    shortDescAr: p.shortDescAr,
    longDescEn: p.longDescEn || p.description,
    longDescAr: p.longDescAr,
    prepNoteEn: p.prepNoteEn,
    prepNoteAr: p.prepNoteAr,
    cardBadgeEn: p.cardBadgeEn,
    cardBadgeAr: p.cardBadgeAr,
    basePrice: Number(p.basePrice),
    basePricePiasters: basePiasters,
    discountType: p.discountType,
    discountValue: Number(p.discountValue),
    discountValuePiasters: p.discountValuePiasters,
    discountedPrice: Number(p.discountedPrice),
    costPerUnitPiasters: p.costPerUnitPiasters,
    packagingCostPiasters: p.packagingCostPiasters,
    calories: p.calories,
    allergens: p.allergens,
    tags: p.tags,
    visibility: p.visibility,
    status: p.status,
    archivedAt: p.archivedAt,
    deletedAt: p.deletedAt,
    imageUrl: p.imageUrl,
    prepTime: p.prepTime,
    servingsDefault: p.servingsDefault,
    isFeatured: p.isFeatured,
    isActive: p.isActive,
    recipeVideoUrl: p.recipeVideoUrl,
    updatedAt: p.updatedAt,
    updatedBy: p.updatedBy,
    guardrails,
    deleteGuard,
    ordersCount: p._count.orderItems,
    images: p.images.map((img) => ({
      id: img.id,
      imageUrl: img.imageUrl,
      cloudinaryPublicId: img.cloudinaryPublicId,
      isPrimary: img.isPrimary,
      displayOrder: img.displayOrder,
      width: img.width,
      height: img.height,
      bytes: img.bytes,
      dominantColor: img.dominantColor,
      altEn: img.altEn,
      altAr: img.altAr,
      createdAt: img.createdAt,
    })),
    ingredients: p.ingredients.map((pi) => {
      const unitPiasters = pi.ingredient.unitPricePiasters;
      const defQty = Number(pi.defaultQuantity);
      const minQty = Number(pi.minQuantity);
      const maxQty = Number(pi.maxQuantity);
      return {
        id: pi.id,
        ingredientId: pi.ingredientId,
        ingredientName: pi.ingredient.nameEn || pi.ingredient.name,
        ingredientNameAr: pi.ingredient.nameAr || pi.ingredient.name,
        ingredientStock: Number(pi.ingredient.stockQuantity),
        lowStockThreshold: Number(pi.ingredient.lowStockThreshold),
        unitLabelEn: pi.ingredient.unitLabelEn || pi.unit || pi.ingredient.unit,
        unitLabelAr: pi.ingredient.unitLabelAr || pi.ingredient.unit,
        unitPricePiasters: unitPiasters,
        defaultQuantity: defQty,
        minQuantity: minQty,
        maxQuantity: maxQty,
        step: Number(pi.step) || 1,
        sortOrder: pi.sortOrder,
        deltaAtMinPiasters: Math.round((minQty - defQty) * unitPiasters),
        deltaAtMaxPiasters: Math.round((maxQty - defQty) * unitPiasters),
        quantity: Number(pi.quantity),
        unit: pi.unit,
        isRequired: pi.isRequired,
        isActive: pi.ingredient.isActive,
      };
    }),
  };
}

export interface UpsertExtendedProductInput {
  categoryId?: string;
  sku?: string | null;
  nameEn?: string;
  nameAr?: string | null;
  slugEn?: string;
  slugAr?: string | null;
  shortDescEn?: string | null;
  shortDescAr?: string | null;
  longDescEn?: string | null;
  longDescAr?: string | null;
  prepNoteEn?: string | null;
  prepNoteAr?: string | null;
  cardBadgeEn?: string | null;
  cardBadgeAr?: string | null;
  basePrice?: number;
  discountType?: DiscountType;
  discountValue?: number;
  costPerUnitEgp?: number;
  packagingCostEgp?: number;
  calories?: number | null;
  allergens?: string[];
  tags?: string[];
  prepTime?: number;
  servingsDefault?: number;
  isFeatured?: boolean;
  visibility?: ProductVisibility;
  status?: RecordStatus;
  recipeVideoUrl?: string | null;
}

export async function updateExtendedProduct(
  id: string,
  input: UpsertExtendedProductInput,
  actor: AdminActor
) {
  const existing = await prisma.product.findUnique({
    where: { id },
    include: { ingredients: { include: { ingredient: true } } },
  });
  if (!existing) throw new Error("PRODUCT_NOT_FOUND");

  const nextBasePiasters =
    input.basePrice !== undefined
      ? Math.max(0, Math.round(input.basePrice * 100))
      : existing.basePricePiasters > 0
      ? existing.basePricePiasters
      : Math.round(Number(existing.basePrice) * 100);

  const nextDiscountType = input.discountType ?? existing.discountType;
  const nextDiscountValue =
    input.discountValue !== undefined ? input.discountValue : Number(existing.discountValue);
  const nextCostPiasters =
    input.costPerUnitEgp !== undefined
      ? Math.max(0, Math.round(input.costPerUnitEgp * 100))
      : existing.costPerUnitPiasters;
  const nextPackagingPiasters =
    input.packagingCostEgp !== undefined
      ? Math.max(0, Math.round(input.packagingCostEgp * 100))
      : existing.packagingCostPiasters;

  // Enforce Section 3 cost floor at the cheapest allowed combination
  const guardrails = evaluateProductPriceRangeAndGuardrails(
    buildProductConfig(
      nextBasePiasters,
      nextDiscountType,
      nextDiscountValue,
      nextCostPiasters,
      nextPackagingPiasters,
      existing.ingredients
    )
  );

  if (guardrails.belowCostBlocked) {
    throw new Error(
      `BELOW_COST_FLOOR: Cheapest combination (${(guardrails.minPricePiasters / 100).toFixed(2)} EGP) is below cost floor (${(guardrails.costFloorPiasters / 100).toFixed(2)} EGP).`
    );
  }

  const baseEgp = nextBasePiasters / 100;
  const prices = calculateProductPrices(baseEgp, nextDiscountType, nextDiscountValue);
  const nextStatus = input.status ?? existing.status;
  const nextIsActive = nextStatus === RecordStatus.ACTIVE;

  let nextSlugEn = existing.slug;
  if (input.slugEn && input.slugEn.trim() && input.slugEn !== existing.slug) {
    let candidate = slugify(input.slugEn);
    let idx = 1;
    while (await prisma.product.findFirst({ where: { slug: candidate, id: { not: id } } })) {
      candidate = `${slugify(input.slugEn)}-${idx++}`;
    }
    nextSlugEn = candidate;
  }

  const updateData: Prisma.ProductUpdateInput = {
    ...(input.categoryId ? { category: { connect: { id: input.categoryId } } } : {}),
    ...(input.nameEn !== undefined
      ? { name: input.nameEn.trim(), nameEn: input.nameEn.trim() }
      : {}),
    ...(input.nameAr !== undefined ? { nameAr: input.nameAr || null } : {}),
    slug: nextSlugEn,
    slugEn: nextSlugEn,
    ...(input.slugAr !== undefined ? { slugAr: input.slugAr || null } : {}),
    ...(input.sku !== undefined ? { sku: input.sku?.trim() || null } : {}),
    ...(input.shortDescEn !== undefined
      ? { shortDescription: input.shortDescEn || null, shortDescEn: input.shortDescEn || null }
      : {}),
    ...(input.shortDescAr !== undefined ? { shortDescAr: input.shortDescAr || null } : {}),
    ...(input.longDescEn !== undefined
      ? { description: input.longDescEn || null, longDescEn: input.longDescEn || null }
      : {}),
    ...(input.longDescAr !== undefined ? { longDescAr: input.longDescAr || null } : {}),
    ...(input.prepNoteEn !== undefined ? { prepNoteEn: input.prepNoteEn || null } : {}),
    ...(input.prepNoteAr !== undefined ? { prepNoteAr: input.prepNoteAr || null } : {}),
    ...(input.cardBadgeEn !== undefined ? { cardBadgeEn: input.cardBadgeEn || null } : {}),
    ...(input.cardBadgeAr !== undefined ? { cardBadgeAr: input.cardBadgeAr || null } : {}),
    basePrice: baseEgp,
    basePricePiasters: nextBasePiasters,
    discountType: nextDiscountType,
    discountValue: nextDiscountValue,
    discountValuePiasters:
      nextDiscountType === DiscountType.FIXED ? Math.round(nextDiscountValue * 100) : 0,
    discountedPrice: prices.discountedPrice,
    costPerUnitPiasters: nextCostPiasters,
    packagingCostPiasters: nextPackagingPiasters,
    ...(input.calories !== undefined ? { calories: input.calories } : {}),
    ...(input.allergens !== undefined ? { allergens: input.allergens } : {}),
    ...(input.tags !== undefined ? { tags: input.tags } : {}),
    ...(input.prepTime !== undefined ? { prepTime: input.prepTime } : {}),
    ...(input.servingsDefault !== undefined ? { servingsDefault: input.servingsDefault } : {}),
    ...(input.isFeatured !== undefined ? { isFeatured: input.isFeatured } : {}),
    ...(input.visibility !== undefined ? { visibility: input.visibility } : {}),
    status: nextStatus,
    isActive: nextIsActive,
    archivedAt: nextStatus === RecordStatus.ARCHIVED ? existing.archivedAt || new Date() : null,
    ...(input.recipeVideoUrl !== undefined ? { recipeVideoUrl: input.recipeVideoUrl || null } : {}),
    updatedBy: { connect: { id: actor.userId } },
  };

  const updated = await prisma.product.update({
    where: { id },
    data: updateData,
  });

  await logAdminAudit({
    adminUserId: actor.userId,
    adminName: actor.fullName,
    action: "PRODUCT_UPDATE",
    entityType: "PRODUCT",
    entityId: id,
    beforeJson: {
      nameEn: existing.nameEn || existing.name,
      nameAr: existing.nameAr,
      basePrice: Number(existing.basePrice),
      discountType: existing.discountType,
      discountValue: Number(existing.discountValue),
      costPerUnitPiasters: existing.costPerUnitPiasters,
      packagingCostPiasters: existing.packagingCostPiasters,
      status: existing.status,
      visibility: existing.visibility,
    },
    afterJson: {
      nameEn: updated.nameEn || updated.name,
      nameAr: updated.nameAr,
      basePrice: Number(updated.basePrice),
      discountType: updated.discountType,
      discountValue: Number(updated.discountValue),
      costPerUnitPiasters: updated.costPerUnitPiasters,
      packagingCostPiasters: updated.packagingCostPiasters,
      status: updated.status,
      visibility: updated.visibility,
    },
    req: actor.req,
  });

  invalidateProductsCache();
  return updated;
}

export async function hardDeleteProductWithGuard(
  id: string,
  typedConfirmation: string,
  actor: AdminActor
) {
  const product = await prisma.product.findUnique({
    where: { id },
    include: {
      images: true,
      ingredients: true,
      _count: { select: { orderItems: true } },
    },
  });
  if (!product) throw new Error("PRODUCT_NOT_FOUND");

  const guard = evaluateProductHardDeleteGuard({
    orderLinesCount: product._count.orderItems,
    walletRefsCount: 0,
  });

  if (!guard.allowed) {
    const err = new Error(guard.reasonEn || "Product cannot be deleted because it appears in orders.");
    (err as Error & { code?: string; meta?: unknown }).code = "HARD_DELETE_BLOCKED";
    (err as Error & { code?: string; meta?: unknown }).meta = {
      ordersCount: product._count.orderItems,
      reasonEn: guard.reasonEn,
      reasonAr: guard.reasonAr,
    };
    throw err;
  }

  const trimmed = (typedConfirmation || "").trim();
  const validConfirm = trimmed === product.name || trimmed === "DELETE";
  if (!validConfirm) {
    throw new Error("TYPED_CONFIRMATION_MISMATCH");
  }

  // Write full JSON snapshot BEFORE physical removal
  await logAdminAudit({
    adminUserId: actor.userId,
    adminName: actor.fullName,
    action: "PRODUCT_HARD_DELETE",
    entityType: "PRODUCT",
    entityId: id,
    beforeJson: product,
    afterJson: { deletedAt: new Date().toISOString() },
    req: actor.req,
  });

  for (const img of product.images) {
    if (img.cloudinaryPublicId) {
      await deleteImageFromCloudinary(img.cloudinaryPublicId);
    }
  }

  await prisma.product.delete({ where: { id } });
  invalidateProductsCache();
  return { deletedId: id };
}

export async function bulkProductAction(
  productIds: string[],
  action: "ACTIVATE" | "DEACTIVATE" | "ARCHIVE" | "RESTORE" | "HARD_DELETE",
  typedConfirmation: string | undefined,
  actor: AdminActor
) {
  if (action === "HARD_DELETE") {
    const expected = `DELETE ${productIds.length}`;
    if ((typedConfirmation || "").trim() !== expected) {
      throw new Error(`TYPED_CONFIRMATION_MISMATCH: Expected '${expected}'`);
    }
    const blocked: Array<{ id: string; name: string; reasonEn: string | null; reasonAr: string | null }> = [];
    let deletedCount = 0;

    for (const pid of productIds) {
      try {
        await hardDeleteProductWithGuard(pid, "DELETE", actor);
        deletedCount++;
      } catch (err: unknown) {
        const meta = (err as { meta?: { reasonEn?: string; reasonAr?: string } }).meta;
        const p = await prisma.product.findUnique({ where: { id: pid }, select: { name: true } });
        blocked.push({
          id: pid,
          name: p?.name || pid,
          reasonEn: meta?.reasonEn || (err instanceof Error ? err.message : "Blocked"),
          reasonAr: meta?.reasonAr || "محظور الحذف لارتباطه بطلبات",
        });
      }
    }
    return { deletedCount, blocked };
  }

  const targetStatus =
    action === "ACTIVATE"
      ? RecordStatus.ACTIVE
      : action === "DEACTIVATE"
      ? RecordStatus.INACTIVE
      : action === "ARCHIVE"
      ? RecordStatus.ARCHIVED
      : RecordStatus.INACTIVE;

  await prisma.product.updateMany({
    where: { id: { in: productIds } },
    data: {
      status: targetStatus,
      isActive: targetStatus === RecordStatus.ACTIVE,
      archivedAt: targetStatus === RecordStatus.ARCHIVED ? new Date() : null,
      updatedById: actor.userId,
    },
  });

  await logAdminAudit({
    adminUserId: actor.userId,
    adminName: actor.fullName,
    action: `PRODUCT_BULK_${action}`,
    entityType: "PRODUCT",
    entityId: productIds.join(","),
    afterJson: { productIds, status: targetStatus },
    req: actor.req,
  });

  invalidateProductsCache();
  return { updatedCount: productIds.length };
}

// ---------------------------------------------------------------------------
// Extended Cloudinary Image Upload + Metadata + Reorder (Section 4.3)
// ---------------------------------------------------------------------------
export async function uploadProductImageValidated(params: {
  productId: string;
  buffer: Buffer;
  isPrimary?: boolean;
  displayOrder?: number;
  altEn?: string;
  altAr?: string;
  actor: AdminActor;
}) {
  const product = await prisma.product.findUnique({
    where: { id: params.productId },
    include: { images: true },
  });
  if (!product) throw new Error("PRODUCT_NOT_FOUND");

  const upload = await uploadImageToCloudinary(
    params.buffer,
    `sufra/products/${params.productId}`
  );

  // Enforce 5MB after Cloudinary optimisation & minimum 800x600 dimensions
  if (upload.bytes > 5 * 1024 * 1024) {
    await deleteImageFromCloudinary(upload.publicId);
    throw new Error("IMAGE_TOO_LARGE_AFTER_OPT");
  }
  if (upload.width < 800 || upload.height < 600) {
    await deleteImageFromCloudinary(upload.publicId);
    const err = new Error(
      `IMAGE_DIMENSIONS_TOO_SMALL: ${upload.width}x${upload.height}px (minimum 800x600 required)`
    );
    (err as Error & { code?: string }).code = "IMAGE_DIMENSIONS_TOO_SMALL";
    throw err;
  }

  const belowRecommended = upload.width < 1200 || upload.height < 900;
  const maxOrder = product.images.reduce((m, img) => Math.max(m, img.displayOrder), -1);
  const shouldBePrimary = Boolean(params.isPrimary || product.images.length === 0);

  if (shouldBePrimary) {
    await prisma.productImage.updateMany({
      where: { productId: params.productId },
      data: { isPrimary: false },
    });
  }

  const created = await prisma.productImage.create({
    data: {
      productId: params.productId,
      imageUrl: upload.secureUrl,
      cloudinaryPublicId: upload.publicId,
      isPrimary: shouldBePrimary,
      displayOrder: params.displayOrder ?? maxOrder + 1,
      width: upload.width,
      height: upload.height,
      bytes: upload.bytes,
      dominantColor: upload.dominantColor,
      altEn: params.altEn || product.nameEn || product.name,
      altAr: params.altAr || product.nameAr || product.name,
    },
  });

  if (shouldBePrimary) {
    await prisma.product.update({
      where: { id: params.productId },
      data: { imageUrl: upload.secureUrl, updatedById: params.actor.userId },
    });
  }

  await logAdminAudit({
    adminUserId: params.actor.userId,
    adminName: params.actor.fullName,
    action: "PRODUCT_IMAGE_UPLOAD",
    entityType: "PRODUCT",
    entityId: params.productId,
    afterJson: {
      imageId: created.id,
      width: created.width,
      height: created.height,
      dominantColor: created.dominantColor,
    },
    req: params.actor.req,
  });

  invalidateProductsCache();
  return { image: created, belowRecommended };
}

export async function reorderProductImages(
  productId: string,
  orderedImageIds: string[],
  actor: AdminActor
) {
  await prisma.$transaction(
    orderedImageIds.map((imageId, idx) =>
      prisma.productImage.updateMany({
        where: { id: imageId, productId },
        data: { displayOrder: idx },
      })
    )
  );

  await logAdminAudit({
    adminUserId: actor.userId,
    adminName: actor.fullName,
    action: "PRODUCT_IMAGES_REORDER",
    entityType: "PRODUCT",
    entityId: productId,
    afterJson: { orderedImageIds },
    req: actor.req,
  });

  invalidateProductsCache();
}

// ---------------------------------------------------------------------------
// Extended Ingredient Management & Audited Stock Adjustments (Sections 4.2, 6, 7)
// ---------------------------------------------------------------------------
export async function adjustIngredientStock(params: {
  ingredientId: string;
  delta: number;
  reason: "MANUAL_RECEIVE" | "MANUAL_CORRECTION" | "MANUAL_WASTE";
  note: string;
  actor: AdminActor;
}) {
  if (!params.note || params.note.trim().length < 2) {
    throw new Error("REASON_NOTE_REQUIRED");
  }

  const result = await prisma.$transaction(async (tx) => {
    const ing = await tx.ingredient.findUnique({ where: { id: params.ingredientId } });
    if (!ing) throw new Error("INGREDIENT_NOT_FOUND");

    const beforeStock = Number(ing.stockQuantity);
    const nextStock = beforeStock + params.delta;
    if (nextStock < 0) {
      throw new Error("NEGATIVE_STOCK_NOT_ALLOWED");
    }

    const updated = await tx.ingredient.update({
      where: { id: params.ingredientId },
      data: { stockQuantity: nextStock },
    });

    await tx.stockMovement.create({
      data: {
        ingredientId: params.ingredientId,
        delta: params.delta,
        balanceAfter: nextStock,
        reason: params.reason as StockMovementReason,
        note: params.note.trim(),
        adminUserId: params.actor.userId,
      },
    });

    return { updated, beforeStock, nextStock };
  });

  await logAdminAudit({
    adminUserId: params.actor.userId,
    adminName: params.actor.fullName,
    action: "INGREDIENT_STOCK_ADJUST",
    entityType: "INGREDIENT",
    entityId: params.ingredientId,
    beforeJson: { stockQuantity: result.beforeStock },
    afterJson: {
      stockQuantity: result.nextStock,
      delta: params.delta,
      reason: params.reason,
      note: params.note.trim(),
    },
    req: params.actor.req,
  });

  invalidateProductsCache();
  return result.updated;
}

export async function hardDeleteIngredientWithGuard(
  id: string,
  typedConfirmation: string,
  actor: AdminActor
) {
  const ing = await prisma.ingredient.findUnique({
    where: { id },
    include: {
      productIngredients: {
        include: { product: { select: { id: true, name: true } } },
      },
      _count: { select: { stockMovements: true } },
    },
  });
  if (!ing) throw new Error("INGREDIENT_NOT_FOUND");

  const orderLinesCount = await prisma.$queryRaw<Array<{ cnt: bigint }>>`
    SELECT COUNT(*)::bigint AS cnt
    FROM "OrderItem"
    WHERE "ingredientsSnapshot"::text LIKE ${`%${id}%`}
  `;
  const usedInOrders = Number(orderLinesCount[0]?.cnt ?? 0);

  const guard = evaluateIngredientHardDeleteGuard({
    attachedProducts: ing.productIngredients.map((pi) => pi.product),
    orderLinesCount: usedInOrders,
  });

  if (!guard.allowed) {
    const err = new Error(guard.reasonEn || "Ingredient cannot be deleted while in use.");
    (err as Error & { code?: string; meta?: unknown }).code = "HARD_DELETE_BLOCKED";
    (err as Error & { code?: string; meta?: unknown }).meta = {
      attachedProducts: ing.productIngredients.map((pi) => pi.product),
      orderLinesCount: usedInOrders,
      reasonEn: guard.reasonEn,
      reasonAr: guard.reasonAr,
    };
    throw err;
  }

  const trimmed = (typedConfirmation || "").trim();
  if (trimmed !== ing.name && trimmed !== "DELETE") {
    throw new Error("TYPED_CONFIRMATION_MISMATCH");
  }

  await logAdminAudit({
    adminUserId: actor.userId,
    adminName: actor.fullName,
    action: "INGREDIENT_HARD_DELETE",
    entityType: "INGREDIENT",
    entityId: id,
    beforeJson: ing,
    afterJson: { deletedAt: new Date().toISOString() },
    req: actor.req,
  });

  if (ing.cloudinaryPublicId) {
    await deleteImageFromCloudinary(ing.cloudinaryPublicId);
  }

  await prisma.ingredient.delete({ where: { id } });
  invalidateProductsCache();
  return { deletedId: id };
}
