import { prisma } from "@/lib/db/prisma";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import {
  deductOrderStockTransactional,
  type OrderLineStockInput,
  type SnapshotIngredientLine,
} from "@/lib/modules/orders/stockService";

export interface WebhookPaymentPayload {
  orderId: string;
  transactionId: string;
  provider: string;
  status: "PAID" | "FAILED";
  signature?: string;
}

export async function processPaymentWebhook(payload: WebhookPaymentPayload) {
  const { orderId, transactionId, provider, status } = payload;

  return await prisma.$transaction(async (tx) => {
    const transition = await tx.order.updateMany({
      where: {
        id: orderId,
        paymentStatus: { not: PaymentStatus.PAID },
      },
      data:
        status === "PAID"
          ? { status: OrderStatus.CONFIRMED, paymentStatus: PaymentStatus.PAID }
          : { paymentStatus: PaymentStatus.FAILED },
    });

    const order = await tx.order.findUnique({
      where: { id: orderId },
      include: { items: true },
    });

    if (!order) {
      throw new Error("ORDER_NOT_FOUND");
    }

    if (transition.count === 0) {
      return order;
    }

    await tx.payment.updateMany({
      where: { orderId },
      data:
        status === "PAID"
          ? { status: PaymentStatus.PAID, transactionId, provider, paidAt: new Date() }
          : { status: PaymentStatus.FAILED, transactionId, provider },
    });

    if (status === "PAID") {
      const stockInputs: OrderLineStockInput[] = order.items.map((item) => ({
        orderItemId: item.id,
        orderQuantity: item.quantity,
        ingredients: ((item.ingredientsSnapshot || []) as unknown as SnapshotIngredientLine[]).map(
          (ingredient) => ({
            ingredientId: ingredient.ingredientId,
            name: ingredient.nameEn,
            perItemQuantity: ingredient.quantity,
          })
        ),
      }));

      await deductOrderStockTransactional(tx, orderId, stockInputs);
    }

    return await tx.order.findUnique({ where: { id: orderId } });
  });
}
