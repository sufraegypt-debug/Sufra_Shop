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
  const where: Prisma.ProductWhereInput = { isActive: true };

  if (options.isFeatured !== undefined) {
    where.isFeatured = options.isFeatured;
  }

  if (options.categorySlug) {
    where.category = { slug: options.categorySlug };
  }

  if (options.search) {
    where.OR = [
      { name: { contains: options.search, mode: "insensitive" } },
      { description: { contains: options.search, mode: "insensitive" } },
    ];
  }

  const products = await prisma.product.findMany({
    where,
    include: {
      category: {
        select: { id: true, name: true, slug: true },
      },
      ingredients: {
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
    const priceInfo = calculateProductPrices(
      product.basePrice,
      product.discountType,
      product.discountValue
    );

    // Compute ingredient stock availability
    let isOutOfStock = false;
    for (const item of product.ingredients) {
      if (item.isRequired && Number(item.ingredient.stockQuantity) < Number(item.quantity)) {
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
      name: product.name,
      nameAr: arCopy.nameAr,
      slug: product.slug,
      description: product.description,
      descriptionAr: arCopy.descriptionAr,
      shortDescription: product.shortDescription,
      shortDescriptionAr: arCopy.shortDescriptionAr,
      basePrice: priceInfo.basePrice,
      discountType: product.discountType,
      discountValue: Number(product.discountValue),
      discountedPrice: priceInfo.discountedPrice,
      discountBadge: priceInfo.discountBadge,
      imageUrl: optimizeCloudinaryUrl(product.imageUrl, 600),
      prepTime: product.prepTime,
      servingsDefault: product.servingsDefault,
      isFeatured: product.isFeatured,
      isOutOfStock,
      category: product.category
        ? {
            ...product.category,
            nameAr: getCategoryArabicName(product.category.slug, product.category.name),
          }
        : product.category,
      ingredients: product.ingredients.map((pi) => ({
        id: pi.ingredient.id,
        name: pi.ingredient.name,
        imageUrl: optimizeCloudinaryUrl(pi.ingredient.imageUrl, 300),
        quantity: Number(pi.quantity),
        unit: pi.unit,
        isRequired: pi.isRequired,
        shelfLifeDays: pi.ingredient.shelfLifeDays,
        stockQuantity: Number(pi.ingredient.stockQuantity),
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
      OR: [{ id: identifier }, { slug: identifier }],
      isActive: true,
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: { orderBy: { displayOrder: "asc" } },
      ingredients: { include: { ingredient: true } },
      customizationGroups: {
        include: {
          group: { include: { options: true } },
        },
      },
    },
  });

  if (!product) return null;

  const priceInfo = calculateProductPrices(
    product.basePrice,
    product.discountType,
    product.discountValue
  );

  let isOutOfStock = false;
  for (const item of product.ingredients) {
    if (item.isRequired && Number(item.ingredient.stockQuantity) < Number(item.quantity)) {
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
    name: product.name,
    nameAr: arCopy.nameAr,
    slug: product.slug,
    description: product.description,
    descriptionAr: arCopy.descriptionAr,
    shortDescription: product.shortDescription,
    shortDescriptionAr: arCopy.shortDescriptionAr,
    basePrice: priceInfo.basePrice,
    discountType: product.discountType,
    discountValue: Number(product.discountValue),
    discountedPrice: priceInfo.discountedPrice,
    discountBadge: priceInfo.discountBadge,
    imageUrl: optimizeCloudinaryUrl(product.imageUrl, 800),
    images: product.images.length > 0
      ? product.images.map((img) => optimizeCloudinaryUrl(img.imageUrl, 800)!)
      : (product.imageUrl ? [optimizeCloudinaryUrl(product.imageUrl, 800)!] : []),
    prepTime: product.prepTime,
    servingsDefault: product.servingsDefault,
    isFeatured: product.isFeatured,
    isOutOfStock,
    category: product.category
      ? {
          ...product.category,
          nameAr: getCategoryArabicName(product.category.slug, product.category.name),
        }
      : product.category,
    ingredients: product.ingredients.map((pi) => ({
      id: pi.ingredient.id,
      name: pi.ingredient.name,
      imageUrl: optimizeCloudinaryUrl(pi.ingredient.imageUrl, 300),
      quantity: Number(pi.quantity),
      unit: pi.unit,
      isRequired: pi.isRequired,
      shelfLifeDays: pi.ingredient.shelfLifeDays,
      stockQuantity: Number(pi.ingredient.stockQuantity),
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
