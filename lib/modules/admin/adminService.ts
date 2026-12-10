import { prisma } from "@/lib/db/prisma";
import { OrderStatus, PaymentStatus, PartnershipRequestStatus, DiscountType } from "@prisma/client";
import { calculateProductPrices, invalidateProductsCache } from "@/lib/modules/products/productService";
import { uploadImageToCloudinary, deleteImageFromCloudinary } from "@/lib/modules/products/cloudinaryService";

// Helper for slug generation
function slugify(text: string): string {
  return text
    .toString()
    .toLowerCase()
    .trim()
    .replace(/\s+/g, "-")
    .replace(/[^\w\-]+/g, "")
    .replace(/\-\-+/g, "-");
}

// -------------------------------------------------------------
// 1. Dashboard Aggregate Statistics
// -------------------------------------------------------------
function getCairoDayKey(date: Date): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export async function getAdminDashboardStats() {
  const now = new Date();
  const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
  const twentyFourHoursAgo = new Date(now.getTime() - 24 * 60 * 60 * 1000);
  const twoHoursAgo = new Date(now.getTime() - 2 * 60 * 60 * 1000);
  const todayCairoKey = getCairoDayKey(now);

  const [
    totalOrdersCount,
    pendingOrdersCount,
    deliveredOrders,
    paidOrders,
    totalProductsCount,
    activeProductsCount,
    totalIngredientsCount,
    pendingPartnershipsCount,
    recentOrders,
    last7DaysOrders,
    lowStockIngredients,
    missingImageProductsCount,
    stuckOrdersCount,
    failedEmails24hCount,
    pendingWalletPayments,
    recentAuditRows,
  ] = await Promise.all([
    prisma.order.count(),
    prisma.order.count({
      where: { status: { in: [OrderStatus.PENDING, OrderStatus.PREPARING] } },
    }),
    prisma.order.aggregate({
      where: {
        OR: [
          { status: OrderStatus.DELIVERED },
          { paymentStatus: PaymentStatus.PAID },
        ],
      },
      _sum: { total: true },
    }),
    prisma.order.count({
      where: { paymentStatus: PaymentStatus.PAID },
    }),
    prisma.product.count(),
    prisma.product.count({ where: { isActive: true } }),
    prisma.ingredient.count({ where: { isActive: true } }),
    prisma.partnershipRequest.count({
      where: {
        status: {
          in: [PartnershipRequestStatus.NEW, PartnershipRequestStatus.IN_REVIEW],
        },
      },
    }),
    prisma.order.findMany({
      take: 8,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { fullName: true, email: true } },
      },
    }),
    prisma.order.findMany({
      where: { createdAt: { gte: sevenDaysAgo } },
      select: {
        total: true,
        status: true,
        paymentStatus: true,
        createdAt: true,
      },
    }),
    prisma.ingredient.findMany({
      where: {
        isActive: true,
        stockQuantity: { lte: 100 },
      },
      orderBy: { stockQuantity: "asc" },
      take: 6,
      select: { id: true, name: true, unit: true, stockQuantity: true },
    }),
    prisma.product.count({
      where: {
        OR: [{ imageUrl: null }, { imageUrl: "" }],
        images: { none: {} },
      },
    }),
    prisma.order.count({
      where: {
        status: {
          in: [OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PREPARING],
        },
        createdAt: { lte: twoHoursAgo },
      },
    }),
    prisma.sentEmail.count({
      where: {
        status: "FAILED",
        createdAt: { gte: twentyFourHoursAgo },
      },
    }),
    prisma.payment.findMany({
      where: {
        method: "E_WALLET_MANUAL",
        status: PaymentStatus.PENDING_VERIFICATION,
      },
      select: { amount: true },
    }),
    prisma.adminAudit.findMany({
      take: 10,
      orderBy: { createdAt: "desc" },
      select: {
        id: true,
        action: true,
        entityType: true,
        entityId: true,
        adminName: true,
        createdAt: true,
      },
    }),
  ]);

  // Build 7-day revenue sparkline buckets ordered oldest -> today (Africa/Cairo)
  const dayBuckets = new Map<string, { date: string; label: string; revenue: number; orders: number }>();
  for (let i = 6; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 24 * 60 * 60 * 1000);
    const key = getCairoDayKey(d);
    const label = new Intl.DateTimeFormat("en-GB-u-nu-latn", {
      timeZone: "Africa/Cairo",
      month: "short",
      day: "numeric",
    }).format(d);
    dayBuckets.set(key, { date: key, label, revenue: 0, orders: 0 });
  }

  let todayOrdersCount = 0;
  let todayRevenue = 0;
  let sevenDayRevenueTotal = 0;

  for (const ord of last7DaysOrders) {
    const key = getCairoDayKey(ord.createdAt);
    const amount = Number(ord.total || 0);
    const isCountedRevenue =
      ord.status !== OrderStatus.CANCELLED &&
      (ord.paymentStatus === PaymentStatus.PAID || ord.status === OrderStatus.DELIVERED || ord.status === OrderStatus.CONFIRMED);

    if (key === todayCairoKey) {
      todayOrdersCount += 1;
      if (isCountedRevenue) todayRevenue += amount;
    }

    const bucket = dayBuckets.get(key);
    if (bucket) {
      bucket.orders += 1;
      if (isCountedRevenue) {
        bucket.revenue += amount;
        sevenDayRevenueTotal += amount;
      }
    }
  }

  const totalRevenue = Number(deliveredOrders._sum.total || 0);
  const pendingWalletAmount = pendingWalletPayments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return {
    totalOrders: totalOrdersCount,
    pendingOrders: pendingOrdersCount,
    totalRevenue,
    paidOrdersCount: paidOrders,
    totalProducts: totalProductsCount,
    activeProducts: activeProductsCount,
    totalIngredients: totalIngredientsCount,
    pendingPartnerships: pendingPartnershipsCount,
    todayOrdersCount,
    todayRevenue,
    sevenDayRevenueTotal,
    sevenDayRevenue: Array.from(dayBuckets.values()),
    lowStockIngredientsCount: lowStockIngredients.length,
    lowStockIngredients: lowStockIngredients.map((i) => ({
      id: i.id,
      name: i.name,
      unit: i.unit,
      stockQuantity: Number(i.stockQuantity),
    })),
    missingImageProductsCount,
    stuckOrdersCount,
    failedEmails24hCount,
    pendingWalletTopupsCount: pendingWalletPayments.length,
    pendingWalletAmount,
    recentActions: recentAuditRows.map((a) => ({
      id: a.id,
      action: a.action,
      entityType: a.entityType,
      entityId: a.entityId,
      adminName: a.adminName,
      createdAt: a.createdAt.toISOString(),
    })),
    recentOrders: recentOrders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customerName: o.user.fullName,
      email: o.user.email,
      total: Number(o.total),
      status: o.status,
      paymentStatus: o.paymentStatus,
      createdAt: o.createdAt,
    })),
  };
}

// -------------------------------------------------------------
// 2. Product Management
// -------------------------------------------------------------
export interface GetAdminProductsOptions {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  isActive?: boolean;
}

export async function getAdminProducts(options: GetAdminProductsOptions = {}) {
  const page = Math.max(1, options.page || 1);
  const limit = Math.max(1, Math.min(100, options.limit || 10));
  const skip = (page - 1) * limit;

  const where: any = {};

  if (options.isActive !== undefined) {
    where.isActive = options.isActive;
  }

  if (options.categoryId) {
    where.categoryId = options.categoryId;
  }

  if (options.search && options.search.trim() !== "") {
    where.OR = [
      { name: { contains: options.search, mode: "insensitive" } },
      { description: { contains: options.search, mode: "insensitive" } },
    ];
  }

  const [totalCount, products] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        category: { select: { id: true, name: true, slug: true } },
        images: { orderBy: { displayOrder: "asc" } },
        ingredients: { include: { ingredient: true } },
      },
    }),
  ]);

  const items = products.map((p) => {
    const prices = calculateProductPrices(p.basePrice, p.discountType, p.discountValue);
    return {
      id: p.id,
      name: p.name,
      slug: p.slug,
      description: p.description,
      shortDescription: p.shortDescription,
      basePrice: prices.basePrice,
      discountType: p.discountType,
      discountValue: Number(p.discountValue),
      discountedPrice: prices.discountedPrice,
      imageUrl: p.imageUrl,
      prepTime: p.prepTime,
      servingsDefault: p.servingsDefault,
      isFeatured: p.isFeatured,
      isActive: p.isActive,
      recipeVideoUrl: p.recipeVideoUrl,
      category: p.category,
      imagesCount: p.images.length,
      ingredientsCount: p.ingredients.length,
      createdAt: p.createdAt,
    };
  });

  return {
    items,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
    },
  };
}

export async function getAdminProductById(id: string) {
  const p = await prisma.product.findUnique({
    where: { id },
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: { orderBy: { displayOrder: "asc" } },
      ingredients: {
        include: {
          ingredient: true,
        },
      },
    },
  });

  if (!p) return null;

  const prices = calculateProductPrices(p.basePrice, p.discountType, p.discountValue);

  return {
    id: p.id,
    categoryId: p.categoryId,
    category: p.category,
    name: p.name,
    slug: p.slug,
    description: p.description,
    shortDescription: p.shortDescription,
    basePrice: prices.basePrice,
    discountType: p.discountType,
    discountValue: Number(p.discountValue),
    discountedPrice: prices.discountedPrice,
    imageUrl: p.imageUrl,
    prepTime: p.prepTime,
    servingsDefault: p.servingsDefault,
    isFeatured: p.isFeatured,
    isActive: p.isActive,
    recipeVideoProvider: p.recipeVideoProvider,
    recipeVideoId: p.recipeVideoId,
    recipeVideoUrl: p.recipeVideoUrl,
    recipeImageUrl: p.recipeImageUrl,
    recipeSteps: p.recipeSteps,
    createdAt: p.createdAt,
    updatedAt: p.updatedAt,
    images: p.images.map((img) => ({
      id: img.id,
      imageUrl: img.imageUrl,
      cloudinaryPublicId: img.cloudinaryPublicId,
      isPrimary: img.isPrimary,
      displayOrder: img.displayOrder,
      createdAt: img.createdAt,
    })),
    ingredients: p.ingredients.map((pi) => ({
      id: pi.id,
      ingredientId: pi.ingredientId,
      ingredientName: pi.ingredient.name,
      ingredientStock: Number(pi.ingredient.stockQuantity),
      quantity: Number(pi.quantity),
      unit: pi.unit,
      isRequired: pi.isRequired,
    })),
  };
}

export interface CreateProductInput {
  categoryId: string;
  name: string;
  slug?: string;
  description?: string;
  shortDescription?: string;
  basePrice: number;
  discountType?: DiscountType;
  discountValue?: number;
  prepTime?: number;
  servingsDefault?: number;
  isFeatured?: boolean;
  isActive?: boolean;
  recipeVideoUrl?: string;
}

export async function createAdminProduct(input: CreateProductInput) {
  const generatedSlug = input.slug || slugify(input.name);

  // Ensure unique slug
  let slug = generatedSlug;
  let counter = 1;
  while (await prisma.product.findUnique({ where: { slug } })) {
    slug = `${generatedSlug}-${counter}`;
    counter++;
  }

  const discountType = input.discountType || DiscountType.NONE;
  const discountValue = input.discountValue || 0;
  const prices = calculateProductPrices(input.basePrice, discountType, discountValue);

  const product = await prisma.product.create({
    data: {
      categoryId: input.categoryId,
      name: input.name,
      slug,
      description: input.description || null,
      shortDescription: input.shortDescription || null,
      basePrice: input.basePrice,
      discountType,
      discountValue,
      discountedPrice: prices.discountedPrice,
      prepTime: input.prepTime ?? 35,
      servingsDefault: input.servingsDefault ?? 2,
      isFeatured: input.isFeatured ?? false,
      isActive: input.isActive ?? true,
      recipeVideoUrl: input.recipeVideoUrl || null,
    },
    include: {
      category: { select: { id: true, name: true, slug: true } },
    },
  });

  invalidateProductsCache();
  return product;
}

export async function updateAdminProduct(id: string, input: Partial<CreateProductInput>) {
  const existing = await prisma.product.findUnique({ where: { id } });
  if (!existing) throw new Error("PRODUCT_NOT_FOUND");

  const basePrice = input.basePrice !== undefined ? input.basePrice : Number(existing.basePrice);
  const discountType = input.discountType !== undefined ? input.discountType : existing.discountType;
  const discountValue = input.discountValue !== undefined ? input.discountValue : Number(existing.discountValue);

  const prices = calculateProductPrices(basePrice, discountType, discountValue);

  const updateData: any = {
    basePrice,
    discountType,
    discountValue,
    discountedPrice: prices.discountedPrice,
  };

  if (input.name !== undefined) updateData.name = input.name;
  if (input.categoryId !== undefined) updateData.categoryId = input.categoryId;
  if (input.description !== undefined) updateData.description = input.description;
  if (input.shortDescription !== undefined) updateData.shortDescription = input.shortDescription;
  if (input.prepTime !== undefined) updateData.prepTime = input.prepTime;
  if (input.servingsDefault !== undefined) updateData.servingsDefault = input.servingsDefault;
  if (input.isFeatured !== undefined) updateData.isFeatured = input.isFeatured;
  if (input.isActive !== undefined) updateData.isActive = input.isActive;
  if (input.recipeVideoUrl !== undefined) updateData.recipeVideoUrl = input.recipeVideoUrl;

  if (input.slug && input.slug !== existing.slug) {
    let slug = slugify(input.slug);
    let counter = 1;
    while (await prisma.product.findFirst({ where: { slug, id: { not: id } } })) {
      slug = `${slugify(input.slug)}-${counter}`;
      counter++;
    }
    updateData.slug = slug;
  }

  const updated = await prisma.product.update({
    where: { id },
    data: updateData,
    include: {
      category: { select: { id: true, name: true, slug: true } },
      images: true,
    },
  });

  invalidateProductsCache();
  return updated;
}

export async function deleteAdminProduct(id: string) {
  // We can either toggle isActive = false or delete
  const product = await prisma.product.update({
    where: { id },
    data: { isActive: false },
  });

  invalidateProductsCache();
  return product;
}

// -------------------------------------------------------------
// 3. Product Image Gallery & Cloudinary Management
// -------------------------------------------------------------
export async function addProductImageToCloudinary(
  productId: string,
  buffer: Buffer,
  isPrimary: boolean = false,
  displayOrder?: number
) {
  const product = await prisma.product.findUnique({
    where: { id: productId },
    include: { images: true },
  });

  if (!product) throw new Error("PRODUCT_NOT_FOUND");

  // Upload to Cloudinary
  const uploadResult = await uploadImageToCloudinary(buffer, `sufra/products/${productId}`);

  // Calculate display order if not given
  const maxOrder = product.images.reduce((max, img) => Math.max(max, img.displayOrder), -1);
  const orderIndex = displayOrder ?? maxOrder + 1;

  // Check if this should be primary (if set explicitly or if first image)
  const shouldBePrimary = isPrimary || product.images.length === 0;

  if (shouldBePrimary) {
    // Unset primary on all other images for this product
    await prisma.productImage.updateMany({
      where: { productId },
      data: { isPrimary: false },
    });
  }

  const newImage = await prisma.productImage.create({
    data: {
      productId,
      imageUrl: uploadResult.secureUrl,
      cloudinaryPublicId: uploadResult.publicId,
      isPrimary: shouldBePrimary,
      displayOrder: orderIndex,
    },
  });

  // Mirror primary image URL to Product.imageUrl
  if (shouldBePrimary) {
    await prisma.product.update({
      where: { id: productId },
      data: { imageUrl: uploadResult.secureUrl },
    });
  }

  return newImage;
}

export async function updateProductImageDetails(
  productId: string,
  imageId: string,
  data: { isPrimary?: boolean; displayOrder?: number }
) {
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId },
  });

  if (!image) throw new Error("IMAGE_NOT_FOUND");

  if (data.isPrimary === true) {
    // Reset all other images for this product
    await prisma.productImage.updateMany({
      where: { productId },
      data: { isPrimary: false },
    });

    const updated = await prisma.productImage.update({
      where: { id: imageId },
      data: {
        isPrimary: true,
        ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
      },
    });

    // Mirror to Product.imageUrl
    await prisma.product.update({
      where: { id: productId },
      data: { imageUrl: updated.imageUrl },
    });

    return updated;
  }

  const updated = await prisma.productImage.update({
    where: { id: imageId },
    data: {
      ...(data.isPrimary !== undefined ? { isPrimary: data.isPrimary } : {}),
      ...(data.displayOrder !== undefined ? { displayOrder: data.displayOrder } : {}),
    },
  });

  return updated;
}

export async function deleteProductImageFromCloudinary(productId: string, imageId: string) {
  const image = await prisma.productImage.findFirst({
    where: { id: imageId, productId },
  });

  if (!image) throw new Error("IMAGE_NOT_FOUND");

  // Destroy in Cloudinary if public_id exists
  if (image.cloudinaryPublicId) {
    await deleteImageFromCloudinary(image.cloudinaryPublicId);
  }

  // Delete from DB
  await prisma.productImage.delete({
    where: { id: imageId },
  });

  // If deleted image was primary, select the next available image as primary or clear Product.imageUrl
  if (image.isPrimary) {
    const nextPrimary = await prisma.productImage.findFirst({
      where: { productId },
      orderBy: { displayOrder: "asc" },
    });

    if (nextPrimary) {
      await prisma.productImage.update({
        where: { id: nextPrimary.id },
        data: { isPrimary: true },
      });
      await prisma.product.update({
        where: { id: productId },
        data: { imageUrl: nextPrimary.imageUrl },
      });
    } else {
      await prisma.product.update({
        where: { id: productId },
        data: { imageUrl: null },
      });
    }
  }

  return { success: true };
}

// -------------------------------------------------------------
// 4. Ingredient & ProductIngredient Management
// -------------------------------------------------------------
export interface GetAdminIngredientsOptions {
  page?: number;
  limit?: number;
  search?: string;
  isActive?: boolean;
}

export async function getAdminIngredients(options: GetAdminIngredientsOptions = {}) {
  const page = Math.max(1, options.page || 1);
  const limit = Math.max(1, Math.min(100, options.limit || 10));
  const skip = (page - 1) * limit;

  const where: any = {};
  if (options.isActive !== undefined) {
    where.isActive = options.isActive;
  }
  if (options.search && options.search.trim() !== "") {
    where.name = { contains: options.search, mode: "insensitive" };
  }

  const [totalCount, ingredients] = await Promise.all([
    prisma.ingredient.count({ where }),
    prisma.ingredient.findMany({
      where,
      skip,
      take: limit,
      orderBy: { name: "asc" },
      include: {
        _count: { select: { productIngredients: true } },
      },
    }),
  ]);

  return {
    items: ingredients.map((i) => ({
      id: i.id,
      name: i.name,
      description: i.description,
      unit: i.unit,
      stockQuantity: Number(i.stockQuantity),
      shelfLifeDays: i.shelfLifeDays,
      imageUrl: i.imageUrl,
      isActive: i.isActive,
      productsCount: i._count.productIngredients,
      createdAt: i.createdAt,
    })),
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
    },
  };
}

export async function createAdminIngredient(data: {
  name: string;
  description?: string;
  unit?: string;
  stockQuantity: number;
  shelfLifeDays?: number;
  imageUrl?: string;
  isActive?: boolean;
}) {
  const ingredient = await prisma.ingredient.create({
    data: {
      name: data.name,
      description: data.description || null,
      unit: data.unit || "g",
      stockQuantity: data.stockQuantity,
      shelfLifeDays: data.shelfLifeDays ?? 3,
      imageUrl: data.imageUrl || null,
      isActive: data.isActive ?? true,
    },
  });

  return ingredient;
}

export async function updateAdminIngredient(
  id: string,
  data: {
    name?: string;
    description?: string;
    unit?: string;
    stockQuantity?: number;
    shelfLifeDays?: number;
    imageUrl?: string;
    isActive?: boolean;
  }
) {
  const updated = await prisma.ingredient.update({
    where: { id },
    data,
  });
  return updated;
}

export async function deleteAdminIngredient(id: string) {
  const updated = await prisma.ingredient.update({
    where: { id },
    data: { isActive: false },
  });
  return updated;
}

export async function uploadIngredientImageToCloudinary(ingredientId: string, buffer: Buffer) {
  const ingredient = await prisma.ingredient.findUnique({ where: { id: ingredientId } });
  if (!ingredient) throw new Error("INGREDIENT_NOT_FOUND");

  if (ingredient.cloudinaryPublicId) {
    await deleteImageFromCloudinary(ingredient.cloudinaryPublicId);
  }

  const uploadResult = await uploadImageToCloudinary(buffer, `sufra/ingredients/${ingredientId}`);

  const updated = await prisma.ingredient.update({
    where: { id: ingredientId },
    data: {
      imageUrl: uploadResult.secureUrl,
      cloudinaryPublicId: uploadResult.publicId,
    },
  });

  return updated;
}

export async function deleteIngredientImageFromCloudinary(ingredientId: string) {
  const ingredient = await prisma.ingredient.findUnique({ where: { id: ingredientId } });
  if (!ingredient) throw new Error("INGREDIENT_NOT_FOUND");

  if (ingredient.cloudinaryPublicId) {
    await deleteImageFromCloudinary(ingredient.cloudinaryPublicId);
  }

  const updated = await prisma.ingredient.update({
    where: { id: ingredientId },
    data: {
      imageUrl: null,
      cloudinaryPublicId: null,
    },
  });

  return updated;
}

export async function attachIngredientToProduct(
  productId: string,
  data: { ingredientId: string; quantity: number; unit?: string; isRequired?: boolean }
) {
  const existing = await prisma.productIngredient.findFirst({
    where: { productId, ingredientId: data.ingredientId },
  });

  if (existing) {
    const updated = await prisma.productIngredient.update({
      where: { id: existing.id },
      data: {
        quantity: data.quantity,
        unit: data.unit || existing.unit,
        isRequired: data.isRequired ?? existing.isRequired,
      },
      include: { ingredient: true },
    });
    return updated;
  }

  const attached = await prisma.productIngredient.create({
    data: {
      productId,
      ingredientId: data.ingredientId,
      quantity: data.quantity,
      unit: data.unit || "g",
      isRequired: data.isRequired ?? true,
    },
    include: { ingredient: true },
  });

  return attached;
}

export async function updateProductIngredientDetails(
  productIngredientId: string,
  data: { quantity?: number; unit?: string; isRequired?: boolean }
) {
  const updated = await prisma.productIngredient.update({
    where: { id: productIngredientId },
    data,
    include: { ingredient: true },
  });
  return updated;
}

export async function removeIngredientFromProduct(productIngredientId: string) {
  await prisma.productIngredient.delete({
    where: { id: productIngredientId },
  });
  return { success: true };
}

// -------------------------------------------------------------
// 5. Orders Management
// -------------------------------------------------------------
export interface GetAdminOrdersOptions {
  page?: number;
  limit?: number;
  status?: OrderStatus;
  search?: string;
}

export async function getAdminOrders(options: GetAdminOrdersOptions = {}) {
  const page = Math.max(1, options.page || 1);
  const limit = Math.max(1, Math.min(100, options.limit || 10));
  const skip = (page - 1) * limit;

  const where: any = {};
  if (options.status) {
    where.status = options.status;
  }

  if (options.search && options.search.trim() !== "") {
    const query = options.search.trim();
    where.OR = [
      { orderNumber: { contains: query, mode: "insensitive" } },
      { user: { fullName: { contains: query, mode: "insensitive" } } },
      { user: { email: { contains: query, mode: "insensitive" } } },
    ];
  }

  const [totalCount, orders] = await Promise.all([
    prisma.order.count({ where }),
    prisma.order.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        address: true,
        items: true,
        payments: true,
      },
    }),
  ]);

  return {
    items: orders.map((o) => ({
      id: o.id,
      orderNumber: o.orderNumber,
      customer: o.user,
      address: o.address,
      status: o.status,
      paymentStatus: o.paymentStatus,
      paymentMethod: o.paymentMethod,
      subtotal: Number(o.subtotal),
      deliveryFee: Number(o.deliveryFee),
      discount: Number(o.discount),
      total: Number(o.total),
      itemsCount: o.items.length,
      items: o.items.map((i) => ({
        id: i.id,
        productName: i.productName,
        quantity: i.quantity,
        unitPrice: Number(i.unitPrice),
        subtotal: Number(i.subtotal),
      })),
      createdAt: o.createdAt,
    })),
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
    },
  };
}

export async function updateAdminOrderStatus(
  id: string,
  data: { status?: OrderStatus; paymentStatus?: PaymentStatus }
) {
  if (data.paymentStatus === PaymentStatus.PAID) {
    throw new Error("PAYMENT_RECORD_REQUIRED");
  }

  const updateData: any = {};
  if (data.status && Object.values(OrderStatus).includes(data.status)) {
    updateData.status = data.status;
  }
  if (data.paymentStatus && Object.values(PaymentStatus).includes(data.paymentStatus)) {
    updateData.paymentStatus = data.paymentStatus;
  }

  const updated = await prisma.order.update({
    where: { id },
    data: updateData,
    include: {
      user: { select: { id: true, fullName: true, email: true, phone: true } },
      address: true,
      items: true,
    },
  });

  return updated;
}

// -------------------------------------------------------------
// 6. Partnership Requests Management
// -------------------------------------------------------------
export interface GetAdminPartnershipOptions {
  page?: number;
  limit?: number;
  status?: PartnershipRequestStatus;
}

export async function getAdminPartnershipRequests(options: GetAdminPartnershipOptions = {}) {
  const page = Math.max(1, options.page || 1);
  const limit = Math.max(1, Math.min(100, options.limit || 10));
  const skip = (page - 1) * limit;

  const where: any = {};
  if (options.status) {
    where.status = options.status;
  }

  const [totalCount, requests] = await Promise.all([
    prisma.partnershipRequest.count({ where }),
    prisma.partnershipRequest.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        partnershipType: true,
      },
    }),
  ]);

  return {
    items: requests,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.ceil(totalCount / limit),
    },
  };
}

export async function updateAdminPartnershipRequestStatus(
  id: string,
  status: PartnershipRequestStatus
) {
  const updated = await prisma.partnershipRequest.update({
    where: { id },
    data: { status },
  });
  return updated;
}
