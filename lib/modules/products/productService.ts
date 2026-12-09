import { prisma } from "@/lib/db/prisma";
import { Prisma } from "@prisma/client";
import { getCategoryArabicName, getProductArabicCopy } from "@/lib/i18n.catalog";

export interface ProductFilterOptions {
  categorySlug?: string;
  isFeatured?: boolean;
  search?: string;
}

export function calculateProductPrices(
  basePrice: number | Prisma.Decimal,
  discountType: string,
  discountValue: number | Prisma.Decimal
) {
  const base = typeof basePrice === "number" ? basePrice : Number(basePrice);
  const discount = typeof discountValue === "number" ? discountValue : Number(discountValue);

  let discountedPrice = base;
  let discountBadge = "";

  if (discountType === "PERCENTAGE" && discount > 0) {
    discountedPrice = Math.max(0, base - (base * discount) / 100);
    discountBadge = `${Math.round(discount)}%`;
  } else if (discountType === "FIXED" && discount > 0) {
    discountedPrice = Math.max(0, base - discount);
    const percentage = Math.round((discount / base) * 100);
    discountBadge = `${percentage}%`;
  }

  return {
    basePrice: base,
    discountedPrice,
    discountBadge,
  };
}

export function parseYouTubeVideo(urlOrId?: string | null) {
  if (!urlOrId) return { videoId: null, isShorts: false };

  const str = urlOrId.trim();

  const shortsMatch = str.match(/(?:youtube\.com\/shorts\/|youtu\.be\/shorts\/)([a-zA-Z0-9_-]{11})/);
  if (shortsMatch) {
    return { videoId: shortsMatch[1], isShorts: true };
  }

  const watchMatch = str.match(/(?:youtube\.com\/watch\?v=|youtu\.be\/)([a-zA-Z0-9_-]{11})/);
  if (watchMatch) {
    return { videoId: watchMatch[1], isShorts: false };
  }

  if (/^[a-zA-Z0-9_-]{11}$/.test(str)) {
    return { videoId: str, isShorts: false };
  }

  return { videoId: null, isShorts: false };
}

export function optimizeCloudinaryUrl(url?: string | null, width = 600): string | null {
  if (!url) return null;
  if (!url.includes("res.cloudinary.com") || url.includes("f_auto,q_auto")) {
    return url;
  }
  return url.replace("/upload/", `/upload/f_auto,q_auto,w_${width}/`);
}

async function fetchProductsFromDb(options: ProductFilterOptions = {}) {
  const where: Prisma.ProductWhereInput = {
    isActive: true,
    status: "ACTIVE",
    visibility: "VISIBLE",
  };

  if (options.isFeatured !== undefined) {
    where.isFeatured = options.isFeatured;
  }

  if (options.categorySlug) {
    where.category = { slug: options.categorySlug };
  }

  if (options.search) {
    where.OR = [
      { name: { contains: options.search, mode: "insensitive" } },
      { nameAr: { contains: options.search, mode: "insensitive" } },
      { description: { contains: options.search, mode: "insensitive" } },
    ];
  }

  const products = await prisma.product.findMany({
    where,
    include: {
      category: {
        select: { id: true, name: true, nameAr: true, slug: true },
      },
      images: {
        orderBy: { displayOrder: "asc" },
      },
      ingredients: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        include: { ingredient: true },
      },
      customizationGroups: {
        include: {
          group: {
            include: { options: true },
          },
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });

  return products.map((product) => {
    const baseEgp =
      product.basePricePiasters > 0
        ? product.basePricePiasters / 100
        : Number(product.basePrice);
    const priceInfo = calculateProductPrices(
      baseEgp,
      product.discountType,
      product.discountValue
    );

    let isOutOfStock = false;
    for (const item of product.ingredients) {
      const defQty = Number(item.defaultQuantity ?? item.quantity);
      const minQty = Number(item.minQuantity ?? 0);
      if (item.isRequired && minQty > 0 && Number(item.ingredient.stockQuantity) < defQty) {
        isOutOfStock = true;
        break;
      }
    }

    const arCopy = getProductArabicCopy(
      product.slug,
      product.name,
      product.shortDescription,
      product.description
    );
    const primaryImage = product.images.find((i) => i.isPrimary) || product.images[0] || null;
    const rawImg = primaryImage?.imageUrl || product.imageUrl;

    return {
      id: product.id,
      name: product.nameEn || product.name,
      nameAr: product.nameAr || arCopy.nameAr,
      slug: product.slugEn || product.slug,
      slugAr: product.slugAr || null,
      description: product.longDescEn || product.description,
      descriptionAr: product.longDescAr || arCopy.descriptionAr,
      shortDescription: product.shortDescEn || product.shortDescription,
      shortDescriptionAr: product.shortDescAr || arCopy.shortDescriptionAr,
      basePrice: priceInfo.basePrice,
      basePricePiasters:
        product.basePricePiasters > 0
          ? product.basePricePiasters
          : Math.round(Number(product.basePrice) * 100),
      discountType: product.discountType,
      discountValue: Number(product.discountValue),
      discountedPrice: priceInfo.discountedPrice,
      discountBadge: priceInfo.discountBadge,
      imageUrl: optimizeCloudinaryUrl(rawImg, 800),
      rawImageUrl: rawImg,
      imageAltAr: primaryImage?.altAr || product.nameAr || arCopy.nameAr,
      imageAltEn: primaryImage?.altEn || product.nameEn || product.name,
      imageWidth: primaryImage?.width || 800,
      imageHeight: primaryImage?.height || 600,
      prepTime: product.prepTime,
      servingsDefault: product.servingsDefault,
      isFeatured: product.isFeatured,
      isOutOfStock,
      category: product.category
        ? {
            ...product.category,
            name:
              /^e2e/i.test(product.category.name) || product.category.slug === "e2e-category"
                ? "Meal Kits"
                : product.category.name,
            nameAr:
              /^e2e/i.test(product.category.name) || product.category.slug === "e2e-category"
                ? "وجبات جاهزة للطبخ"
                : product.category.nameAr ||
                  getCategoryArabicName(product.category.slug, product.category.name),
          }
        : product.category,
      ingredients: product.ingredients.map((pi) => ({
        id: pi.ingredient.id,
        name: pi.ingredient.nameEn || pi.ingredient.name,
        nameAr: pi.ingredient.nameAr || pi.ingredient.name,
        imageUrl: optimizeCloudinaryUrl(pi.ingredient.imageUrl, 300),
        quantity: Number(pi.quantity),
        defaultQuantity: Number(pi.defaultQuantity ?? pi.quantity),
        minQuantity: Number(pi.minQuantity ?? 0),
        maxQuantity: Number(pi.maxQuantity ?? pi.quantity),
        step: Number(pi.step ?? 1),
        unitPricePiasters: pi.ingredient.unitPricePiasters,
        unit: pi.ingredient.unitLabelEn || pi.unit,
        unitLabelAr: pi.ingredient.unitLabelAr || pi.unit,
        isRequired: pi.isRequired,
        shelfLifeDays: pi.ingredient.shelfLifeDays,
        stockQuantity: Number(pi.ingredient.stockQuantity),
        isActive: pi.ingredient.isActive,
      })),
      customizationGroups: product.customizationGroups.map((cg) => ({
        id: cg.group.id,
        name: cg.group.name,
        type: cg.group.type,
        isRequired: cg.group.isRequired,
        options: cg.group.options.map((opt) => ({
          id: opt.id,
          name: opt.name,
          priceModifier: Number(opt.priceModifier),
        })),
      })),
    };
  });
}

type ProductListItem = Awaited<ReturnType<typeof fetchProductsFromDb>>;
let inMemoryProductsCache: Record<string, { data: ProductListItem; timestamp: number }> = {};
const PRODUCT_CACHE_TTL_MS = 5 * 60 * 1000; // 5 minutes

export function invalidateProductsCache() {
  inMemoryProductsCache = {};
}

export async function getProducts(options: ProductFilterOptions = {}) {
  // If active search query, bypass cache for real-time search
  if (options.search) {
    return fetchProductsFromDb(options);
  }

  const categoryKey = options.categorySlug || "all";
  const featuredKey = options.isFeatured !== undefined ? String(options.isFeatured) : "all";
  const cacheKey = `${categoryKey}:${featuredKey}`;

  const now = Date.now();
  const cached = inMemoryProductsCache[cacheKey];

  if (cached && now - cached.timestamp < PRODUCT_CACHE_TTL_MS) {
    return cached.data;
  }

  const freshData = await fetchProductsFromDb(options);
  inMemoryProductsCache[cacheKey] = { data: freshData, timestamp: now };

  return freshData;
}

export async function getProductByIdOrSlug(identifier: string) {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: identifier }, { slug: identifier }, { slugAr: identifier }],
      isActive: true,
      status: "ACTIVE",
    },
    include: {
      category: { select: { id: true, name: true, nameAr: true, slug: true } },
      images: { orderBy: { displayOrder: "asc" } },
      ingredients: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        include: { ingredient: true },
      },
      customizationGroups: {
        include: {
          group: { include: { options: true } },
        },
      },
    },
  });

  if (!product) return null;

  const baseEgp =
    product.basePricePiasters > 0
      ? product.basePricePiasters / 100
      : Number(product.basePrice);
  const priceInfo = calculateProductPrices(
    baseEgp,
    product.discountType,
    product.discountValue
  );

  let isOutOfStock = false;
  for (const item of product.ingredients) {
    const defQty = Number(item.defaultQuantity ?? item.quantity);
    const minQty = Number(item.minQuantity ?? 0);
    if (item.isRequired && minQty > 0 && Number(item.ingredient.stockQuantity) < defQty) {
      isOutOfStock = true;
      break;
    }
  }

  const arCopy = getProductArabicCopy(
    product.slug,
    product.name,
    product.shortDescription,
    product.description
  );

  return {
    id: product.id,
    name: product.nameEn || product.name,
    nameAr: product.nameAr || arCopy.nameAr,
    slug: product.slugEn || product.slug,
    slugAr: product.slugAr || null,
    description: product.longDescEn || product.description,
    descriptionAr: product.longDescAr || arCopy.descriptionAr,
    shortDescription: product.shortDescEn || product.shortDescription,
    shortDescriptionAr: product.shortDescAr || arCopy.shortDescriptionAr,
    basePrice: priceInfo.basePrice,
    basePricePiasters:
      product.basePricePiasters > 0
        ? product.basePricePiasters
        : Math.round(Number(product.basePrice) * 100),
    discountType: product.discountType,
    discountValue: Number(product.discountValue),
    discountedPrice: priceInfo.discountedPrice,
    discountBadge: priceInfo.discountBadge,
    imageUrl: optimizeCloudinaryUrl(product.imageUrl, 800),
    images:
      product.images.length > 0
        ? product.images.map((img) => optimizeCloudinaryUrl(img.imageUrl, 800)!)
        : product.imageUrl
        ? [optimizeCloudinaryUrl(product.imageUrl, 800)!]
        : [],
    prepTime: product.prepTime,
    servingsDefault: product.servingsDefault,
    isFeatured: product.isFeatured,
    isOutOfStock,
    category: product.category
      ? {
          ...product.category,
          name:
            /^e2e/i.test(product.category.name) || product.category.slug === "e2e-category"
              ? "Meal Kits"
              : product.category.name,
          nameAr:
            /^e2e/i.test(product.category.name) || product.category.slug === "e2e-category"
              ? "وجبات جاهزة للطبخ"
              : product.category.nameAr ||
                getCategoryArabicName(product.category.slug, product.category.name),
        }
      : product.category,
    ingredients: product.ingredients.map((pi) => ({
      id: pi.ingredient.id,
      name: pi.ingredient.nameEn || pi.ingredient.name,
      nameAr: pi.ingredient.nameAr || pi.ingredient.name,
      imageUrl: optimizeCloudinaryUrl(pi.ingredient.imageUrl, 300),
      quantity: Number(pi.quantity),
      defaultQuantity: Number(pi.defaultQuantity ?? pi.quantity),
      minQuantity: Number(pi.minQuantity ?? 0),
      maxQuantity: Number(pi.maxQuantity ?? pi.quantity),
      step: Number(pi.step ?? 1),
      unitPricePiasters: pi.ingredient.unitPricePiasters,
      unit: pi.ingredient.unitLabelEn || pi.unit,
      unitLabelAr: pi.ingredient.unitLabelAr || pi.unit,
      isRequired: pi.isRequired,
      shelfLifeDays: pi.ingredient.shelfLifeDays,
      stockQuantity: Number(pi.ingredient.stockQuantity),
      isActive: pi.ingredient.isActive,
    })),
    customizationGroups: product.customizationGroups.map((cg) => ({
      id: cg.group.id,
      name: cg.group.name,
      type: cg.group.type,
      isRequired: cg.group.isRequired,
      options: cg.group.options.map((opt) => ({
        id: opt.id,
        name: opt.name,
        priceModifier: Number(opt.priceModifier),
      })),
    })),
    recipe: {
      imageUrl: product.recipeImageUrl || "/Resepy.png",
      videoProvider: product.recipeVideoProvider || "YOUTUBE",
      videoId: parseYouTubeVideo(product.recipeVideoUrl || product.recipeVideoId).videoId,
      videoUrl: product.recipeVideoUrl || null,
      isShorts: parseYouTubeVideo(product.recipeVideoUrl || product.recipeVideoId).isShorts,
      stepsAr: arCopy.stepsAr || [],
      steps: (() => {
        if (!product.recipeSteps) return [];
        try {
          const parsed = JSON.parse(product.recipeSteps);
          if (Array.isArray(parsed)) return parsed.map((s) => String(s));
          return product.recipeSteps.split("\n").filter((s) => s.trim().length > 0);
        } catch {
          return product.recipeSteps.split("\n").filter((s) => s.trim().length > 0);
        }
      })(),
    },
  };
}
