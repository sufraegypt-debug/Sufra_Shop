import { prisma } from "@/lib/db/prisma";
import { OrderStatus, PaymentStatus } from "@prisma/client";

export interface WebhookPaymentPayload {
  orderId: string;
  transactionId: string;
  provider: string;
  status: "PAID" | "FAILED";
  signature?: string;
}

export async function processPaymentWebhook(payload: WebhookPaymentPayload) {
  const { orderId, transactionId, provider, status } = payload;

  const order = await prisma.order.findUnique({
    where: { id: orderId },
    include: {
      items: {
        include: {
          product: {
            include: {
              ingredients: true,
            },
          },
        },
      },
      payments: true,
    },
  });

  if (!order) {
    throw new Error("ORDER_NOT_FOUND");
  }

  if (status === "PAID") {
    // If order was already paid, return
    if (order.paymentStatus === PaymentStatus.PAID) {
      return order;
    }

    return await prisma.$transaction(async (tx) => {
      // 1. Update Order status
      const updatedOrder = await tx.order.update({
        where: { id: orderId },
        data: {
          status: OrderStatus.CONFIRMED,
          paymentStatus: PaymentStatus.PAID,
        },
      });

      // 2. Update Payment record
      await tx.payment.updateMany({
        where: { orderId },
        data: {
          status: PaymentStatus.PAID,
          transactionId,
          provider,
          paidAt: new Date(),
        },
      });

      // 3. Decrement Ingredient Stock for Card/Wallet orders
      for (const item of order.items) {
        for (const pi of item.product.ingredients) {
          if (pi.isRequired) {
            const requiredAmount = Number(pi.quantity) * item.quantity;
            await tx.ingredient.update({
              where: { id: pi.ingredientId },
              data: {
                stockQuantity: {
                  decrement: requiredAmount,
                },
              },
            });
          }
        }
      }

      return updatedOrder;
    });
  } else {
    // Payment failed
    await prisma.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: PaymentStatus.FAILED,
      },
    });

    await prisma.payment.updateMany({
      where: { orderId },
      data: {
        status: PaymentStatus.FAILED,
        transactionId,
        provider,
      },
    });

    return await prisma.order.findUnique({ where: { id: orderId } });
  }
}
