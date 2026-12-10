import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { OrderStatus, PaymentStatus } from "@prisma/client";
import {
  deductOrderStockTransactional,
  InsufficientStockError,
  releaseOrderStockTransactional,
  type OrderLineStockInput,
  type SnapshotIngredientLine,
} from "@/lib/modules/orders/stockService";
import { logAdminAudit } from "@/lib/modules/admin/auditService";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true, locale: true } },
        address: true,
        items: {
          include: {
            product: {
              select: { id: true, name: true, nameAr: true, imageUrl: true },
            },
          },
        },
        payments: true,
        stockMovements: {
          orderBy: { createdAt: "desc" },
          include: {
            ingredient: { select: { name: true, nameAr: true, unitLabelEn: true } },
          },
        },
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Order not found." },
        { status: 404 }
      );
    }

    const confirmationEmail = await prisma.sentEmail.findFirst({
      where: {
        recipientEmail: order.user.email,
        template: { key: "ORDER_CONFIRMATION" },
        createdAt: { gte: new Date(order.createdAt.getTime() - 60_000) },
      },
      orderBy: { createdAt: "desc" },
      include: { template: true },
    });

    return NextResponse.json({
      success: true,
      data: {
        ...order,
        subtotal: Number(order.subtotal),
        deliveryFee: Number(order.deliveryFee),
        discount: Number(order.discount),
        total: Number(order.total),
        items: order.items.map((item) => ({
          id: item.id,
          productId: item.productId,
          productName: item.productName,
          productNameEn: item.productNameEn || item.productName,
          productNameAr: item.productNameAr,
          quantity: item.quantity,
          unitPrice: Number(item.unitPrice),
          basePriceSnapshotPiasters: item.basePriceSnapshotPiasters,
          unitPriceSnapshotPiasters: item.unitPriceSnapshotPiasters,
          discountSnapshotPiasters: item.discountSnapshotPiasters,
          ingredientsSnapshot: item.ingredientsSnapshot,
          subtotal: Number(item.subtotal),
        })),
        confirmationEmail: confirmationEmail
          ? {
              id: confirmationEmail.id,
              status: confirmationEmail.status,
              subject:
                confirmationEmail.subject ||
                confirmationEmail.template.subject.replace(
                  "{{orderNumber}}",
                  order.orderNumber
                ),
              sentAt: confirmationEmail.sentAt || confirmationEmail.createdAt,
              recipientEmail: confirmationEmail.recipientEmail,
              htmlSnapshot: confirmationEmail.template.htmlBody
                .replaceAll("{{customerName}}", order.user.fullName)
                .replaceAll("{{fullName}}", order.user.fullName)
                .replaceAll("{{orderNumber}}", order.orderNumber)
                .replaceAll("{{totalAmount}}", Number(order.total).toFixed(2))
                .replaceAll("{{paymentMethod}}", order.paymentMethod),
            }
          : null,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load order details.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "orders.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();
    const nextStatus = body.status as OrderStatus | undefined;
    const nextPaymentStatus = body.paymentStatus as PaymentStatus | undefined;

    const existing = await prisma.order.findUnique({
      where: { id },
      include: {
        payments: true,
        items: {
          include: {
            product: {
              include: { ingredients: { include: { ingredient: true } } },
            },
          },
        },
      },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Order not found." },
        { status: 404 }
      );
    }

    const paymentToMarkPaid = existing.payments.find(
      (payment) =>
        payment.status === PaymentStatus.PENDING ||
        payment.status === PaymentStatus.PENDING_VERIFICATION
    );
    const hasPaidPayment = existing.payments.some(
      (payment) => payment.status === PaymentStatus.PAID
    );
    if (
      nextPaymentStatus === PaymentStatus.PAID &&
      !paymentToMarkPaid &&
      !hasPaidPayment
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "PAYMENT_RECORD_REQUIRED",
          message: "A pending payment record is required before marking this order as paid.",
        },
        { status: 409 }
      );
    }

    const updated = await prisma.$transaction(async (tx) => {
      const targetStatus =
        nextStatus ||
        (nextPaymentStatus === PaymentStatus.PAID ? OrderStatus.CONFIRMED : undefined);
      const timeline = Array.isArray(existing.statusTimeline)
        ? [...existing.statusTimeline]
        : [];
      if (targetStatus && targetStatus !== existing.status) {
        timeline.push({
          status: targetStatus,
          changedAt: new Date().toISOString(),
          changedById: adminUser.userId,
          changedByName: adminUser.fullName,
        });
      }

      const ord = await tx.order.update({
        where: { id },
        data: {
          ...(targetStatus ? { status: targetStatus } : {}),
          ...(nextPaymentStatus ? { paymentStatus: nextPaymentStatus } : {}),
          lastUpdatedById: adminUser.userId,
          statusTimeline: timeline as object[],
        },
      });

      if (nextPaymentStatus === PaymentStatus.PAID && paymentToMarkPaid) {
        await tx.payment.update({
          where: { id: paymentToMarkPaid.id },
          data: {
            status: PaymentStatus.PAID,
            paidAt: new Date(),
            reviewedById: adminUser.userId,
            reviewedAt: new Date(),
          },
        });
      }

      const shouldDeductStock =
        (nextPaymentStatus === PaymentStatus.PAID ||
          (targetStatus &&
            ["CONFIRMED", "PREPARING", "READY", "OUT_FOR_DELIVERY", "DELIVERED"].includes(
              targetStatus
            ))) &&
        !existing.stockDeductedAt;

      if (shouldDeductStock) {
        const stockInputs: OrderLineStockInput[] = existing.items.map((item) => {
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

        await deductOrderStockTransactional(tx, id, stockInputs, adminUser.userId);
      }

      if (nextStatus === OrderStatus.CANCELLED && existing.stockDeductedAt && !existing.stockReleasedAt) {
        await releaseOrderStockTransactional(tx, id, "ORDER_CANCEL_RELEASE", adminUser.userId);
      } else if (
        nextPaymentStatus === PaymentStatus.REFUNDED &&
        existing.stockDeductedAt &&
        !existing.stockReleasedAt
      ) {
        await releaseOrderStockTransactional(tx, id, "ORDER_REFUND_RELEASE", adminUser.userId);
      }

      return ord;
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "ORDER_STATUS_UPDATE",
      entityType: "ORDER",
      entityId: id,
      beforeJson: {
        status: existing.status,
        paymentStatus: existing.paymentStatus,
      },
      afterJson: {
        status: updated.status,
        paymentStatus: updated.paymentStatus,
      },
      req,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    if (error instanceof InsufficientStockError) {
      return NextResponse.json(
        {
          success: false,
          error: "OUT_OF_STOCK",
          message: `Insufficient stock for ${error.ingredientName} (need ${error.required}, available ${error.available}, shortfall ${error.shortfall}).`,
          meta: {
            ingredientName: error.ingredientName,
            required: error.required,
            available: error.available,
            shortfall: error.shortfall,
          },
        },
        { status: 409 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to update order status.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
