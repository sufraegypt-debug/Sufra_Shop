import { createHmac, timingSafeEqual } from "node:crypto";
import { prisma } from "@/lib/db/prisma";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import {
  deductOrderStockTransactional,
  type OrderLineStockInput,
  type SnapshotIngredientLine,
} from "@/lib/modules/orders/stockService";

export interface WebhookPaymentPayload {
  gatewayOrderId: string;
  transactionId: string;
  provider: string;
  status: "PAID" | "FAILED";
}

type JsonRecord = Record<string, unknown>;

function asRecord(value: unknown): JsonRecord | null {
  return value !== null && typeof value === "object" && !Array.isArray(value)
    ? (value as JsonRecord)
    : null;
}

function hmacValue(value: unknown): string | null {
  if (typeof value === "string" || typeof value === "boolean" || typeof value === "number") {
    return String(value);
  }
  return null;
}

export function buildPaymobHmacPayload(payload: unknown): string | null {
  const body = asRecord(payload);
  if (!body) return null;

  const transaction = asRecord(body.obj) ?? body;
  const order = asRecord(transaction.order) ?? asRecord(body.order);
  const sourceData = asRecord(transaction.source_data) ?? asRecord(body.source_data);
  const getField = (field: string) => transaction[field] ?? body[field];
  const getSourceField = (field: string) =>
    sourceData?.[field] ?? transaction[`source_data.${field}`] ?? body[`source_data.${field}`];

  const values = [
    getField("amount_cents"),
    getField("created_at"),
    getField("currency"),
    getField("error_occured"),
    getField("has_parent_transaction"),
    transaction.id ?? body.id,
    getField("integration_id"),
    getField("is_3d_secure"),
    getField("is_auth"),
    getField("is_capture"),
    getField("is_refunded"),
    getField("is_standalone_payment"),
    getField("is_voided"),
    order?.id ?? transaction.order_id ?? body.order_id,
    getField("owner"),
    getField("pending"),
    getSourceField("pan"),
    getSourceField("sub_type"),
    getSourceField("type"),
    getField("success"),
  ];
  const stringValues = values.map(hmacValue);
  if (stringValues.some((value) => value === null)) return null;
  return (stringValues as string[]).join("");
}

export function verifyPaymobWebhookSignature(
  payload: unknown,
  signature: string | null
): boolean {
  const secret = process.env.PAYMOB_HMAC_SECRET?.trim();
  if (!secret) {
    throw new Error("PAYMOB_HMAC_SECRET_NOT_CONFIGURED");
  }

  if (!signature || !/^[\da-f]{128}$/i.test(signature)) {
    return false;
  }

  const hmacPayload = buildPaymobHmacPayload(payload);
  if (hmacPayload === null) return false;

  const expected = createHmac("sha512", secret).update(hmacPayload, "utf8").digest();
  const supplied = Buffer.from(signature, "hex");
  return timingSafeEqual(expected, supplied);
}

function parseWebhookPayload(payload: unknown): WebhookPaymentPayload {
  const body = asRecord(payload);
  if (!body) {
    throw new Error("INVALID_WEBHOOK_PAYLOAD");
  }

  const transaction = asRecord(body.obj) ?? body;
  const order = asRecord(transaction.order) ?? asRecord(body.order);
  const orderId = order?.id ?? transaction.order_id ?? body.order_id;
  const transactionId = transaction.id ?? body.id;
  const success = transaction.success ?? body.success;
  const pending = transaction.pending ?? body.pending;
  const successValue = success === true || success === "true"
    ? true
    : success === false || success === "false"
      ? false
      : null;
  const pendingValue = pending === true || pending === "true"
    ? true
    : pending === false || pending === "false"
      ? false
      : null;

  if (
    (typeof orderId !== "string" && typeof orderId !== "number") ||
    (typeof transactionId !== "string" && typeof transactionId !== "number") ||
    successValue === null
  ) {
    throw new Error("INVALID_WEBHOOK_PAYLOAD");
  }
  if (successValue === false && pendingValue !== false) {
    throw new Error("INVALID_WEBHOOK_PAYLOAD");
  }

  return {
    gatewayOrderId: String(orderId),
    transactionId: String(transactionId),
    provider: "PAYMOB",
    status: successValue ? "PAID" : "FAILED",
  };
}

export async function processPaymentWebhook(payload: unknown, signature: string | null) {
  if (!verifyPaymobWebhookSignature(payload, signature)) {
    throw new Error("INVALID_WEBHOOK_SIGNATURE");
  }

  const { gatewayOrderId, transactionId, provider, status } = parseWebhookPayload(payload);

  return await prisma.$transaction(async (tx) => {
    const payment = await tx.payment.findFirst({
      where: { provider, providerOrderId: gatewayOrderId },
      select: { id: true, orderId: true },
    });

    if (!payment) {
      throw new Error("ORDER_NOT_FOUND");
    }

    const { orderId } = payment;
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

    await tx.payment.update({
      where: { id: payment.id },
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
