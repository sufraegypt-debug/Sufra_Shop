import { prisma } from "@/lib/db/prisma";

export interface ProductFilterOptions {
  categorySlug?: string;
  isFeatured?: boolean;
  search?: string;
}

export function calculateProductPrices(basePrice: number, discountType: string, discountValue: number) {
  let discountedPrice = basePrice;
  let discountBadge = "";

  if (discountType === "PERCENTAGE" && discountValue > 0) {
    discountedPrice = Math.max(0, basePrice - (basePrice * discountValue) / 100);
    discountBadge = `${Math.round(discountValue)}%`;
  } else if (discountType === "FIXED" && discountValue > 0) {
    discountedPrice = Math.max(0, basePrice - discountValue);
    const percentage = Math.round((discountValue / basePrice) * 100);
    discountBadge = `${percentage}%`;
  }

  return {
    basePrice,
    discountedPrice,
    discountBadge,
  };
}

export async function getProducts(options: ProductFilterOptions = {}) {
  const where: any = { isActive: true };

  if (options.isFeatured !== undefined) {
    where.isFeatured = options.isFeatured;
  }

  if (options.categorySlug) {
    where.category = { slug: options.categorySlug };
  }

  if (options.search) {
    where.OR = [
      { name: { contains: options.search } },
      { description: { contains: options.search } },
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
      if (item.isRequired && item.ingredient.stockQuantity < item.quantity) {
        isOutOfStock = true;
        break;
      }
    }

    return {
      id: product.id,
      name: product.name,
      slug: product.slug,
      description: product.description,
      shortDescription: product.shortDescription,
      basePrice: priceInfo.basePrice,
      discountType: product.discountType,
      discountValue: product.discountValue,
      discountedPrice: priceInfo.discountedPrice,
      discountBadge: priceInfo.discountBadge,
      imageUrl: product.imageUrl,
      prepTime: product.prepTime,
      servingsDefault: product.servingsDefault,
      isFeatured: product.isFeatured,
      isOutOfStock,
      category: product.category,
      ingredients: product.ingredients.map((pi) => ({
        id: pi.ingredient.id,
        name: pi.ingredient.name,
        quantity: pi.quantity,
        unit: pi.unit,
        isRequired: pi.isRequired,
        shelfLifeDays: pi.ingredient.shelfLifeDays,
        stockQuantity: pi.ingredient.stockQuantity,
      })),
      customizationGroups: product.customizationGroups.map((cg) => ({
        id: cg.group.id,
        name: cg.group.name,
        type: cg.group.type,
        isRequired: cg.group.isRequired,
        options: cg.group.options.map((opt) => ({
          id: opt.id,
          name: opt.name,
          priceModifier: opt.priceModifier,
        })),
      })),
    };
  });
}

export async function getProductByIdOrSlug(identifier: string) {
  const product = await prisma.product.findFirst({
    where: {
      OR: [{ id: identifier }, { slug: identifier }],
      isActive: true,
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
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
    if (item.isRequired && item.ingredient.stockQuantity < item.quantity) {
      isOutOfStock = true;
      break;
    }
  }

  return {
    id: product.id,
    name: product.name,
    slug: product.slug,
    description: product.description,
    shortDescription: product.shortDescription,
    basePrice: priceInfo.basePrice,
    discountType: product.discountType,
    discountValue: product.discountValue,
    discountedPrice: priceInfo.discountedPrice,
    discountBadge: priceInfo.discountBadge,
    imageUrl: product.imageUrl,
    prepTime: product.prepTime,
    servingsDefault: product.servingsDefault,
    isFeatured: product.isFeatured,
    isOutOfStock,
    category: product.category,
    ingredients: product.ingredients.map((pi) => ({
      id: pi.ingredient.id,
      name: pi.ingredient.name,
      quantity: pi.quantity,
      unit: pi.unit,
      isRequired: pi.isRequired,
      shelfLifeDays: pi.ingredient.shelfLifeDays,
      stockQuantity: pi.ingredient.stockQuantity,
    })),
    customizationGroups: product.customizationGroups.map((cg) => ({
      id: cg.group.id,
      name: cg.group.name,
      type: cg.group.type,
      isRequired: cg.group.isRequired,
      options: cg.group.options.map((opt) => ({
        id: opt.id,
        name: opt.name,
        priceModifier: opt.priceModifier,
      })),
    })),
    recipe: {
      imageUrl: product.recipeImageUrl || "/Resepy.png",
      videoProvider: product.recipeVideoProvider || "YOUTUBE",
      videoId: product.recipeVideoId || null,
    },
  };
}
