import { prisma } from "@/lib/db/prisma";
import { uploadImageToCloudinary } from "@/lib/modules/products/cloudinaryService";
import { OrderStatus, PaymentStatus, PaymentMethod } from "@prisma/client";
import { sendTransactionalPushNotification } from "@/lib/modules/notifications/pushService";
import {
  deductOrderStockTransactional,
  releaseOrderStockTransactional,
  type OrderLineStockInput,
  type SnapshotIngredientLine,
} from "@/lib/modules/orders/stockService";
import { logAdminAudit } from "@/lib/modules/admin/auditService";

function generateOrderNumber(): string {
  const timestamp = Date.now().toString().slice(-4);
  const random = Math.floor(1000 + Math.random() * 9000);
  return `SUFRA-${timestamp}-${random}`;
}

export interface SubmitEWalletProofInput {
  userId: string;
  addressId: string;
  screenshotBuffer: Buffer;
  orderId?: string;
}

export async function submitEWalletProof(input: SubmitEWalletProofInput) {
  const { userId, addressId, screenshotBuffer, orderId } = input;

  // 1. Upload screenshot to Cloudinary using existing service
  const uploadRes = await uploadImageToCloudinary(screenshotBuffer, "sufra/e-wallet-proofs");
  const proofScreenshotUrl = uploadRes.secureUrl;

  // If an existing pending order was passed
  if (orderId) {
    const existingOrder = await prisma.order.findFirst({
      where: { id: orderId, userId },
      include: { payments: true },
    });

    if (!existingOrder) {
      throw new Error("ORDER_NOT_FOUND");
    }

    const updatedOrder = await prisma.$transaction(async (tx) => {
      const order = await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.PENDING,
          paymentStatus: PaymentStatus.PENDING_VERIFICATION,
          paymentMethod: PaymentMethod.E_WALLET_MANUAL,
        },
      });

      // Update or create Payment
      if (existingOrder.payments.length > 0) {
        await tx.payment.update({
          where: { id: existingOrder.payments[0].id },
          data: {
            method: PaymentMethod.E_WALLET_MANUAL,
            status: PaymentStatus.PENDING_VERIFICATION,
            proofScreenshotUrl,
          },
        });
      } else {
        await tx.payment.create({
          data: {
            orderId,
            amount: existingOrder.total,
            currency: "EGP",
            method: PaymentMethod.E_WALLET_MANUAL,
            status: PaymentStatus.PENDING_VERIFICATION,
            proofScreenshotUrl,
          },
        });
      }

      return order;
    });

    return updatedOrder;
  }

  // Otherwise, create order from cart and attach screenshot
  const address = await prisma.address.findFirst({
    where: { id: addressId, userId },
  });

  if (!address) {
    throw new Error("ADDRESS_NOT_FOUND");
  }

  const cart = await prisma.cart.findUnique({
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

  // Stock availability check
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

  for (const ingId in ingredientRequirements) {
    const item = ingredientRequirements[ingId];
    if (item.available < item.required) {
      throw new Error(`OUT_OF_STOCK:${item.name}`);
    }
  }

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

  const newOrder = await prisma.$transaction(async (tx) => {
    const order = await tx.order.create({
      data: {
        userId,
        addressId: address.id,
        orderNumber,
        status: OrderStatus.PENDING,
        subtotal,
        deliveryFee,
        discount: 0,
        total,
        paymentStatus: PaymentStatus.PENDING_VERIFICATION,
        paymentMethod: PaymentMethod.E_WALLET_MANUAL,
        items: {
          create: orderItemsData,
        },
        payments: {
          create: {
            amount: total,
            currency: "EGP",
            method: PaymentMethod.E_WALLET_MANUAL,
            status: PaymentStatus.PENDING_VERIFICATION,
            proofScreenshotUrl,
          },
        },
      },
      include: {
        items: true,
        address: true,
        payments: true,
      },
    });

    // Clear cart items
    await tx.cartItem.deleteMany({
      where: { cartId: cart.id },
    });

    return order;
  });

  return newOrder;
}

export async function getPendingEWalletVerifications() {
  return await prisma.payment.findMany({
    where: {
      method: PaymentMethod.E_WALLET_MANUAL,
      status: PaymentStatus.PENDING_VERIFICATION,
    },
    include: {
      order: {
        include: {
          user: {
            select: { id: true, fullName: true, email: true, phone: true },
          },
          items: true,
          address: true,
        },
      },
    },
    orderBy: { createdAt: "desc" },
  });
}

export async function verifyEWalletPayment(
  paymentId: string,
  action: "APPROVE" | "REJECT",
  rejectionReason?: string,
  actor?: { userId: string; fullName: string; req?: Request }
) {
  const payment = await prisma.payment.findUnique({
    where: { id: paymentId },
    include: {
      order: {
        include: {
          items: {
            include: {
              product: {
                include: {
                  ingredients: { include: { ingredient: true } },
                },
              },
            },
          },
        },
      },
    },
  });

  if (!payment) {
    throw new Error("PAYMENT_NOT_FOUND");
  }

  if (payment.status !== PaymentStatus.PENDING_VERIFICATION) {
    throw new Error("PAYMENT_ALREADY_PROCESSED");
  }

  if (action === "REJECT" && (!rejectionReason || rejectionReason.trim().length < 2)) {
    throw new Error("REJECTION_REASON_REQUIRED");
  }

  const order = payment.order;

  if (action === "APPROVE") {
    const updated = await prisma.$transaction(async (tx) => {
      const timeline = Array.isArray(order.statusTimeline) ? [...order.statusTimeline] : [];
      timeline.push({
        status: OrderStatus.CONFIRMED,
        changedAt: new Date().toISOString(),
        changedById: actor?.userId || null,
        changedByName: actor?.fullName || "Admin",
        note: "E-wallet transfer approved",
      });

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.CONFIRMED,
          paymentStatus: PaymentStatus.PAID,
          lastUpdatedById: actor?.userId || null,
          statusTimeline: timeline as object[],
        },
      });

      await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: PaymentStatus.PAID,
          paidAt: new Date(),
          reviewedById: actor?.userId || null,
          reviewedAt: new Date(),
        },
      });

      // Transactional row-locked stock deduction (using order snapshot or recipe ingredients)
      const stockInputs: OrderLineStockInput[] = order.items.map((item) => {
        const snap = Array.isArray(item.ingredientsSnapshot)
          ? (item.ingredientsSnapshot as unknown as SnapshotIngredientLine[])
          : [];
        if (snap.length > 0) {
          return {
            orderItemId: item.id,
            orderQuantity: item.quantity,
            ingredients: snap.map((s) => ({
              ingredientId: s.ingredientId,
              name: s.nameEn || s.ingredientId,
              perItemQuantity: s.quantity,
            })),
          };
        }
        return {
          orderItemId: item.id,
          orderQuantity: item.quantity,
          ingredients: item.product.ingredients
            .filter((pi) => pi.isRequired)
            .map((pi) => ({
              ingredientId: pi.ingredientId,
              name: pi.ingredient.name,
              perItemQuantity: Number(pi.quantity),
            })),
        };
      });

      await deductOrderStockTransactional(tx, order.id, stockInputs, actor?.userId);
      return updatedOrder;
    });

    await logAdminAudit({
      adminUserId: actor?.userId || null,
      adminName: actor?.fullName || "Admin",
      action: "WALLET_PAYMENT_APPROVE",
      entityType: "PAYMENT",
      entityId: paymentId,
      beforeJson: { paymentStatus: payment.status, orderStatus: order.status },
      afterJson: { paymentStatus: "PAID", orderStatus: "CONFIRMED", orderNumber: order.orderNumber },
      req: actor?.req,
    });

    try {
      await sendTransactionalPushNotification("E_WALLET_APPROVED", order.userId, {
        orderNumber: order.orderNumber,
        total: Number(order.total).toFixed(2),
      });
    } catch (err) {
      console.error("Error sending push notification on approve:", err);
    }

    return updated;
  } else {
    const cleanReason = (rejectionReason || "").trim();
    const updated = await prisma.$transaction(async (tx) => {
      const timeline = Array.isArray(order.statusTimeline) ? [...order.statusTimeline] : [];
      timeline.push({
        status: OrderStatus.CANCELLED,
        changedAt: new Date().toISOString(),
        changedById: actor?.userId || null,
        changedByName: actor?.fullName || "Admin",
        note: `E-wallet rejected: ${cleanReason}`,
      });

      const updatedOrder = await tx.order.update({
        where: { id: order.id },
        data: {
          status: OrderStatus.CANCELLED,
          paymentStatus: PaymentStatus.FAILED,
          lastUpdatedById: actor?.userId || null,
          statusTimeline: timeline as object[],
        },
      });

      await tx.payment.update({
        where: { id: paymentId },
        data: {
          status: PaymentStatus.FAILED,
          rejectionReason: cleanReason,
          reviewedById: actor?.userId || null,
          reviewedAt: new Date(),
        },
      });

      await releaseOrderStockTransactional(tx, order.id, "ORDER_CANCEL_RELEASE", actor?.userId);
      return updatedOrder;
    });

    await logAdminAudit({
      adminUserId: actor?.userId || null,
      adminName: actor?.fullName || "Admin",
      action: "WALLET_PAYMENT_REJECT",
      entityType: "PAYMENT",
      entityId: paymentId,
      beforeJson: { paymentStatus: payment.status, orderStatus: order.status },
      afterJson: {
        paymentStatus: "FAILED",
        orderStatus: "CANCELLED",
        rejectionReason: cleanReason,
      },
      req: actor?.req,
    });

    try {
      await sendTransactionalPushNotification("E_WALLET_REJECTED", order.userId, {
        orderNumber: order.orderNumber,
        reason: cleanReason,
      });
    } catch (err) {
      console.error("Error sending push notification on reject:", err);
    }

    return updated;
  }
}
