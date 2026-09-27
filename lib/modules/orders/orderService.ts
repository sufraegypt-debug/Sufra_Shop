import { prisma } from "@/lib/db/prisma";
import { getOrCreateCart } from "@/lib/modules/cart/cartService";
import { z } from "zod";
import { OrderStatus, PaymentStatus, PaymentMethod } from "@prisma/client";

export const CreateOrderSchema = z.object({
  addressId: z.string().min(1, "Shipping address is required"),
  paymentMethod: z.enum(["COD", "CARD", "WALLET"]).default("COD"),
  notes: z.string().optional(),
});

function generateOrderNumber(): string {
  const timestamp = Date.now().toString().slice(-4);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `SUFRA-${timestamp}-${random}`;
}

export async function createOrder(userId: string, input: z.infer<typeof CreateOrderSchema>) {
  const validated = CreateOrderSchema.parse(input);

  // 1. Verify Shipping Address
  const address = await prisma.address.findFirst({
    where: { id: validated.addressId, userId },
  });

  if (!address) {
    throw new Error("ADDRESS_NOT_FOUND");
  }

  // 2. Fetch User Cart
  const cart = await prisma.cart.findFirst({
    where: { userId },
    include: {
      items: {
        include: {
          product: {
            include: {
              ingredients: {
                include: { ingredient: true },
              },
            },
          },
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new Error("EMPTY_CART");
  }

  // 3. Compute Stock Requirements & Check Ingredient Stock
  const ingredientRequirements: Record<string, { name: string; required: number; available: number }> = {};

  for (const cartItem of cart.items) {
    for (const pi of cartItem.product.ingredients) {
      if (pi.isRequired) {
        const requiredAmount = Number(pi.quantity) * cartItem.quantity;
        const ingId = pi.ingredientId;

        if (!ingredientRequirements[ingId]) {
          ingredientRequirements[ingId] = {
            name: pi.ingredient.name,
            required: 0,
            available: Number(pi.ingredient.stockQuantity),
          };
        }

        ingredientRequirements[ingId].required += requiredAmount;
      }
    }
  }

  // Verify stock sufficiency
  for (const ingId in ingredientRequirements) {
    const item = ingredientRequirements[ingId];
    if (item.available < item.required) {
      throw new Error(`OUT_OF_STOCK:${item.name}`);
    }
  }

  // 4. Calculate Order Subtotal & Total
  let subtotal = 0;
  const orderItemsData = cart.items.map((item) => {
    const unitPriceNum = Number(item.unitPrice);
    const itemSubtotal = unitPriceNum * item.quantity;
    subtotal += itemSubtotal;

    return {
      productId: item.productId,
      productName: item.product.name,
      quantity: item.quantity,
      unitPrice: unitPriceNum,
      customizationData: item.customizationData,
      subtotal: itemSubtotal,
    };
  });

  const deliveryFee = 25.0;
  const total = subtotal + deliveryFee;
  const orderNumber = generateOrderNumber();

  const isCod = validated.paymentMethod === "COD";
  const initialOrderStatus = isCod ? OrderStatus.CONFIRMED : OrderStatus.PENDING;
  const initialPaymentStatus = PaymentStatus.PENDING;

  // 5. Database Transaction: Create Order, OrderItems, Payment & Decrement Stock if COD
  const order = await prisma.$transaction(async (tx) => {
    const newOrder = await tx.order.create({
      data: {
        userId,
        addressId: address.id,
        orderNumber,
        status: initialOrderStatus,
        subtotal,
        deliveryFee,
        discount: 0,
        total,
        paymentStatus: initialPaymentStatus,
        paymentMethod: validated.paymentMethod as PaymentMethod,
        items: {
          create: orderItemsData,
        },
        payments: {
          create: {
            amount: total,
            currency: "EGP",
            method: validated.paymentMethod as PaymentMethod,
            status: initialPaymentStatus,
          },
        },
      },
      include: {
        items: true,
        address: true,
        payments: true,
      },
    });

    // If COD, immediately decrement ingredient stock
    if (isCod) {
      for (const ingId in ingredientRequirements) {
        const requiredAmount = ingredientRequirements[ingId].required;
        await tx.ingredient.update({
          where: { id: ingId },
          data: {
            stockQuantity: {
              decrement: requiredAmount,
            },
          },
        });
      }
    }

    // Clear user cart
    await tx.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    return newOrder;
  });

  return order;
}

export async function getUserOrders(userId: string) {
  return await prisma.order.findMany({
    where: { userId },
    include: {
      items: true,
      address: true,
      payments: true,
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function getOrderDetails(userId: string, orderId: string) {
  return await prisma.order.findFirst({
    where: {
      id: orderId,
      userId,
    },
    include: {
      items: true,
      address: true,
      payments: true,
    },
  });
}
