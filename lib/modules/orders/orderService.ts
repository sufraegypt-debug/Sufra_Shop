import { prisma } from "@/lib/db/prisma";
import { z } from "zod";
import { OrderStatus, PaymentStatus, PaymentMethod } from "@prisma/client";
import { calculateServerProductPrice } from "@/lib/modules/pricing/pricingService";
import {
  deductOrderStockTransactional,
  type OrderLineStockInput,
  type SnapshotIngredientLine,
} from "@/lib/modules/orders/stockService";
import { debitWalletTx } from "@/lib/modules/wallet/walletService";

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

function parseCartQuantities(customizationJson: string): {
  quantities: Record<string, number>;
  selectedOptions: Array<{ groupId?: string; optionId?: string }>;
} {
  const quantities: Record<string, number> = {};
  const selectedOptions: Array<{ groupId?: string; optionId?: string }> = [];
  try {
    const parsed = JSON.parse(customizationJson || "[]");
    if (Array.isArray(parsed)) {
      for (const entry of parsed) {
        if (!entry || typeof entry !== "object") continue;
        if (entry.type === "INGREDIENT_QUANTITY" && entry.ingredientId) {
          quantities[String(entry.ingredientId)] = Number(entry.quantity);
        } else if (entry.type === "REMOVED_INGREENT" || entry.type === "REMOVED_INGREDIENT") {
          if (entry.ingredientId) quantities[String(entry.ingredientId)] = 0;
        } else if (entry.optionId || entry.id) {
          selectedOptions.push({ groupId: entry.groupId, optionId: entry.optionId || entry.id });
        }
      }
    }
  } catch {
    // fallback defaults
  }
  return { quantities, selectedOptions };
}

export async function createOrder(userId: string, input: z.infer<typeof CreateOrderSchema>) {
  const validated = CreateOrderSchema.parse(input);

  const address = await prisma.address.findFirst({
    where: { id: validated.addressId, userId },
  });

  if (!address) {
    throw new Error("ADDRESS_NOT_FOUND");
  }

  const cart = await prisma.cart.findUnique({
    where: { userId },
    include: {
      items: {
        include: {
          product: true,
        },
      },
    },
  });

  if (!cart || cart.items.length === 0) {
    throw new Error("EMPTY_CART");
  }

  // Build authoritative server prices and bilingual + ingredient snapshots
  let subtotalPiasters = 0;
  const preparedLines: Array<{
    productId: string;
    productName: string;
    productNameEn: string;
    productNameAr: string;
    quantity: number;
    unitPrice: number;
    basePriceSnapshotPiasters: number;
    unitPriceSnapshotPiasters: number;
    discountSnapshotPiasters: number;
    ingredientsSnapshot: SnapshotIngredientLine[];
    customizationData: string;
    subtotal: number;
    stockIngredients: Array<{ ingredientId: string; name: string; perItemQuantity: number }>;
  }> = [];

  for (const item of cart.items) {
    const { quantities, selectedOptions } = parseCartQuantities(item.customizationData);
    const serverPricing = await calculateServerProductPrice({
      productId: item.productId,
      quantities,
      selectedOptions,
    });

    const lineTotalPiasters = serverPricing.finalUnitPiasters * item.quantity;
    subtotalPiasters += lineTotalPiasters;

    const ingSnapshot: SnapshotIngredientLine[] = serverPricing.ingredientLines
      .filter((line) => !line.removed)
      .map((line) => ({
        ingredientId: line.ingredientId,
        nameEn: line.nameEn,
        nameAr: line.nameAr,
        quantity: line.clampedQuantity,
        defaultQuantity: line.defaultQuantity,
        unitPricePiasters: line.unitPricePiasters,
        unitLabelEn: line.unitLabelEn,
        unitLabelAr: line.unitLabelAr,
      }));

    preparedLines.push({
      productId: item.productId,
      productName: item.product.name,
      productNameEn: serverPricing.productNameEn,
      productNameAr: serverPricing.productNameAr,
      quantity: item.quantity,
      unitPrice: serverPricing.finalUnitEgpExact,
      basePriceSnapshotPiasters: serverPricing.basePricePiasters,
      unitPriceSnapshotPiasters: serverPricing.finalUnitPiasters,
      discountSnapshotPiasters: serverPricing.discountPiasters,
      ingredientsSnapshot: ingSnapshot,
      customizationData: item.customizationData,
      subtotal: lineTotalPiasters / 100,
      stockIngredients: ingSnapshot.map((s) => ({
        ingredientId: s.ingredientId,
        name: s.nameEn,
        perItemQuantity: s.quantity,
      })),
    });
  }

  const subtotal = subtotalPiasters / 100;
  const deliveryFee = 25.0;
  const total = subtotal + deliveryFee;
  const orderNumber = generateOrderNumber();

  const isCod = validated.paymentMethod === "COD";
  const isWallet = validated.paymentMethod === "WALLET";
  const initialOrderStatus = isCod || isWallet ? OrderStatus.CONFIRMED : OrderStatus.PENDING;
  const initialPaymentStatus = isWallet ? PaymentStatus.PAID : PaymentStatus.PENDING;

  const shippingSnapshot = JSON.stringify({
    fullName: address.fullName,
    phone: address.phone,
    governorate: address.governorate,
    city: address.city,
    area: address.area,
    street: address.street,
    building: address.building,
    floor: address.floor,
    apartment: address.apartment,
    notes: validated.notes || address.notes,
  });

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
        shippingAddressSnapshot: shippingSnapshot,
        statusTimeline: [
          {
            status: initialOrderStatus,
            changedAt: new Date().toISOString(),
            changedByName: "Checkout",
          },
        ],
        items: {
          create: preparedLines.map((line) => ({
            productId: line.productId,
            productName: line.productName,
            productNameEn: line.productNameEn,
            productNameAr: line.productNameAr,
            quantity: line.quantity,
            unitPrice: line.unitPrice,
            basePriceSnapshotPiasters: line.basePriceSnapshotPiasters,
            unitPriceSnapshotPiasters: line.unitPriceSnapshotPiasters,
            discountSnapshotPiasters: line.discountSnapshotPiasters,
            ingredientsSnapshot: line.ingredientsSnapshot as unknown as object[],
            customizationData: line.customizationData,
            subtotal: line.subtotal,
          })),
        },
        payments: {
          create: {
            amount: total,
            currency: "EGP",
            method: validated.paymentMethod as PaymentMethod,
            status: initialPaymentStatus,
            paidAt: isWallet ? new Date() : null,
          },
        },
      },
      include: {
        items: true,
        address: true,
        payments: true,
      },
    });

    if (isWallet) {
      await debitWalletTx(tx, {
        userId,
        amount: total,
        description: `Order #${orderNumber}`,
        referenceId: newOrder.id,
        idempotencyKey: `order:${orderNumber}`,
      });
    }

    if (isCod || isWallet) {
      const stockInputs: OrderLineStockInput[] = newOrder.items.map((createdItem, idx) => ({
        orderItemId: createdItem.id,
        orderQuantity: createdItem.quantity,
        ingredients: preparedLines[idx]?.stockIngredients || [],
      }));
      await deductOrderStockTransactional(tx, newOrder.id, stockInputs);
    }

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
