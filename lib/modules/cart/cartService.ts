import { prisma } from "@/lib/db/prisma";
import { getProductByIdOrSlug } from "@/lib/modules/products/productService";
import { calculateServerProductPrice } from "@/lib/modules/pricing/pricingService";
import { z } from "zod";

export interface CustomizationSelection {
  id: string;
  name: string;
  priceModifier?: number;
  active?: boolean;
}

export const AddToCartSchema = z.object({
  productId: z.string().min(1, "Product ID is required"),
  quantity: z.number().int().min(1, "Quantity must be at least 1").default(1),
  customizationData: z.array(z.any()).optional().default([]),
  ingredientQuantities: z.record(z.string(), z.number()).optional(),
});

export const UpdateCartItemSchema = z.object({
  quantity: z.number().int().min(1, "Quantity must be at least 1"),
});

export async function getOrCreateCart(userId: string | null, sessionId: string | null) {
  if (!userId && !sessionId) {
    throw new Error("SESSION_OR_USER_REQUIRED");
  }

  let cart = null;

  if (userId) {
    cart = await prisma.cart.findFirst({
      where: { userId },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { userId },
        include: {
          items: {
            include: { product: true },
          },
        },
      });
    }
  } else if (sessionId) {
    cart = await prisma.cart.findFirst({
      where: { sessionId },
      include: {
        items: {
          include: { product: true },
        },
      },
    });

    if (!cart) {
      cart = await prisma.cart.create({
        data: { sessionId },
        include: {
          items: {
            include: { product: true },
          },
        },
      });
    }
  }

  return cart;
}

export async function getCartDetails(userId: string | null, sessionId: string | null) {
  const cart = await getOrCreateCart(userId, sessionId);
  if (!cart) return null;

  let subtotal = 0;
  const formattedItems = cart.items.map((item) => {
    const unitPriceNum = Number(item.unitPrice);
    const itemSubtotal = unitPriceNum * item.quantity;
    subtotal += itemSubtotal;

    let parsedCustomization = [];
    try {
      parsedCustomization = JSON.parse(item.customizationData);
    } catch {
      parsedCustomization = [];
    }

    return {
      id: item.id,
      productId: item.productId,
      productName: item.product.name,
      productSlug: item.product.slug,
      imageUrl: item.product.imageUrl,
      quantity: item.quantity,
      unitPrice: unitPriceNum,
      customizationData: parsedCustomization,
      subtotal: itemSubtotal,
    };
  });

  return {
    cartId: cart.id,
    userId: cart.userId,
    sessionId: cart.sessionId,
    items: formattedItems,
    itemCount: formattedItems.reduce((acc, curr) => acc + curr.quantity, 0),
    subtotal,
    deliveryFee: 25.0, // Fixed default EGP delivery fee
    total: subtotal + (formattedItems.length > 0 ? 25.0 : 0),
  };
}

export async function addItemToCart(
  userId: string | null,
  sessionId: string | null,
  input: z.infer<typeof AddToCartSchema>
) {
  const validated = AddToCartSchema.parse(input);
  const cart = await getOrCreateCart(userId, sessionId);
  if (!cart) throw new Error("CART_NOT_FOUND");

  const product = await getProductByIdOrSlug(validated.productId);
  if (!product) {
    throw new Error("PRODUCT_NOT_FOUND");
  }

  if (product.isOutOfStock) {
    throw new Error("OUT_OF_STOCK");
  }

  // Calculate unit price zero-trust server-side in integer piasters
  const quantitiesMap: Record<string, number> = {
    ...(validated.ingredientQuantities || {}),
  };
  const selectedOptions: Array<{ groupId?: string; optionId?: string }> = [];

  if (Array.isArray(validated.customizationData)) {
    for (const entry of validated.customizationData) {
      if (!entry || typeof entry !== "object") continue;
      if (entry.type === "INGREDIENT_QUANTITY" && entry.ingredientId && typeof entry.quantity === "number") {
        quantitiesMap[String(entry.ingredientId)] = entry.quantity;
      } else if (entry.type === "REMOVED_INGREDIENT" && entry.ingredientId) {
        quantitiesMap[String(entry.ingredientId)] = 0;
      } else if (entry.optionId || entry.id) {
        selectedOptions.push({
          groupId: entry.groupId,
          optionId: entry.optionId || entry.id,
        });
      }
    }
  }

  const serverPricing = await calculateServerProductPrice({
    productId: product.id,
    quantities: quantitiesMap,
    selectedOptions,
  });

  const calculatedUnitPrice = serverPricing.finalUnitEgpExact;
  const calculatedUnitPricePiasters = serverPricing.finalUnitPiasters;

  // Store canonical ingredient quantities & options deterministically
  const normalizedCustomization = [
    ...validated.customizationData.filter(
      (x) =>
        x &&
        typeof x === "object" &&
        x.type !== "INGREDIENT_QUANTITY" &&
        x.type !== "REMOVED_INGREDIENT"
    ),
    ...serverPricing.ingredientLines
      .filter((line) => line.clampedQuantity !== line.defaultQuantity)
      .map((line) => ({
        type: "INGREDIENT_QUANTITY",
        ingredientId: line.ingredientId,
        nameEn: line.nameEn,
        nameAr: line.nameAr,
        quantity: line.clampedQuantity,
        defaultQuantity: line.defaultQuantity,
        unitLabelEn: line.unitLabelEn,
        unitLabelAr: line.unitLabelAr,
        unitPricePiasters: line.unitPricePiasters,
        deltaPiasters: line.deltaPiasters,
      })),
  ];
  const customizationJsonString = JSON.stringify(normalizedCustomization);

  // Check if identical product + customization exists in cart
  const existingItem = cart.items.find(
    (item) =>
      item.productId === product.id &&
      item.customizationData === customizationJsonString
  );

  if (existingItem) {
    await prisma.cartItem.update({
      where: { id: existingItem.id },
      data: {
        quantity: existingItem.quantity + validated.quantity,
        unitPrice: calculatedUnitPrice,
        unitPricePiasters: calculatedUnitPricePiasters,
      },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: product.id,
        quantity: validated.quantity,
        unitPrice: calculatedUnitPrice,
        unitPricePiasters: calculatedUnitPricePiasters,
        customizationData: customizationJsonString,
      },
    });
  }

  return await getCartDetails(userId, sessionId);
}

export async function updateCartItem(
  userId: string | null,
  sessionId: string | null,
  itemId: string,
  quantity: number
) {
  const cart = await getOrCreateCart(userId, sessionId);
  if (!cart) throw new Error("CART_NOT_FOUND");

  const cartItem = cart.items.find((item) => item.id === itemId);
  if (!cartItem) {
    throw new Error("ITEM_NOT_FOUND");
  }

  if (quantity <= 0) {
    await prisma.cartItem.delete({ where: { id: itemId } });
  } else {
    await prisma.cartItem.update({
      where: { id: itemId },
      data: { quantity },
    });
  }

  return await getCartDetails(userId, sessionId);
}

export async function removeCartItem(
  userId: string | null,
  sessionId: string | null,
  itemId: string
) {
  const cart = await getOrCreateCart(userId, sessionId);
  if (!cart) throw new Error("CART_NOT_FOUND");

  const cartItem = cart.items.find((item) => item.id === itemId);
  if (!cartItem) {
    throw new Error("ITEM_NOT_FOUND");
  }

  await prisma.cartItem.delete({ where: { id: itemId } });

  return await getCartDetails(userId, sessionId);
}

export async function clearCart(userId: string | null, sessionId: string | null) {
  if (!userId && !sessionId) return;
  const cart = await getOrCreateCart(userId, sessionId);
  if (!cart) return;

  await prisma.cartItem.deleteMany({
    where: { cartId: cart.id },
  });
}

export async function mergeGuestCartToUser(sessionId: string | null, userId: string) {
  if (!sessionId || !userId) return;

  const guestCart = await prisma.cart.findFirst({
    where: { sessionId },
    include: { items: true },
  });

  if (!guestCart) return;

  if (guestCart.items.length > 0) {
    const userCart = await getOrCreateCart(userId, null);
    if (!userCart) return;

    for (const guestItem of guestCart.items) {
      const existingItem = userCart.items.find(
        (item) =>
          item.productId === guestItem.productId &&
          item.customizationData === guestItem.customizationData
      );

      if (existingItem) {
        await prisma.cartItem.update({
          where: { id: existingItem.id },
          data: {
            quantity: existingItem.quantity + guestItem.quantity,
          },
        });
      } else {
        await prisma.cartItem.create({
          data: {
            cartId: userCart.id,
            productId: guestItem.productId,
            quantity: guestItem.quantity,
            unitPrice: guestItem.unitPrice,
            customizationData: guestItem.customizationData,
          },
        });
      }
    }
  }

  await prisma.cart.delete({
    where: { id: guestCart.id },
  });
}
