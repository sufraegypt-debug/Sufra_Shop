import { prisma } from "@/lib/db/prisma";
import { getProductByIdOrSlug, calculateProductPrices } from "@/lib/modules/products/productService";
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
    } catch (e) {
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

  // Calculate unit price zero-trust server-side
  let calculatedUnitPrice = product.discountedPrice;
  const customizationJsonString = JSON.stringify(validated.customizationData);

  // If there are customization options with price modifiers
  if (Array.isArray(validated.customizationData)) {
    for (const opt of validated.customizationData) {
      if (opt && typeof opt.priceModifier === "number") {
        calculatedUnitPrice += opt.priceModifier;
      }
    }
  }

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
      },
    });
  } else {
    await prisma.cartItem.create({
      data: {
        cartId: cart.id,
        productId: product.id,
        quantity: validated.quantity,
        unitPrice: calculatedUnitPrice,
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
