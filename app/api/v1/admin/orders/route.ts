import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { OrderStatus, PaymentMethod, type Prisma } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(1, Math.min(50, parseInt(searchParams.get("limit") || "25", 10)));
    const skip = (page - 1) * limit;

    const status = searchParams.get("status") as OrderStatus | null;
    const paymentMethod = searchParams.get("paymentMethod") as PaymentMethod | null;
    const filter = searchParams.get("filter") || "";
    const from = searchParams.get("from");
    const to = searchParams.get("to");
    const search = (searchParams.get("search") || "").trim();

    const where: Prisma.OrderWhereInput = {};
    if (status) where.status = status;
    if (paymentMethod) where.paymentMethod = paymentMethod;

    if (filter === "stuck") {
      const twoHoursAgo = new Date(Date.now() - 2 * 60 * 60 * 1000);
      where.status = { in: [OrderStatus.PENDING, OrderStatus.CONFIRMED, OrderStatus.PREPARING] };
      where.createdAt = { lte: twoHoursAgo };
    } else if (from || to) {
      where.createdAt = {};
      if (from) where.createdAt.gte = new Date(from);
      if (to) {
        const end = new Date(to);
        end.setHours(23, 59, 59, 999);
        where.createdAt.lte = end;
      }
    }

    if (search) {
      where.OR = [
        { orderNumber: { contains: search, mode: "insensitive" } },
        { user: { fullName: { contains: search, mode: "insensitive" } } },
        { user: { email: { contains: search, mode: "insensitive" } } },
        { user: { phone: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [totalCount, orders, totalSumAgg, pendingCount, confirmedCount, deliveredCount] =
      await Promise.all([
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
        prisma.order.aggregate({ where, _sum: { total: true } }),
        prisma.order.count({ where: { ...where, status: OrderStatus.PENDING } }),
        prisma.order.count({
          where: { ...where, status: { in: [OrderStatus.CONFIRMED, OrderStatus.PREPARING] } },
        }),
        prisma.order.count({ where: { ...where, status: OrderStatus.DELIVERED } }),
      ]);

    const touchedIds = Array.from(
      new Set(orders.map((o) => o.lastUpdatedById).filter((x): x is string => Boolean(x)))
    );
    const touchedUsers =
      touchedIds.length > 0
        ? await prisma.user.findMany({
            where: { id: { in: touchedIds } },
            select: { id: true, fullName: true },
          })
        : [];
    const touchedMap = new Map(touchedUsers.map((u) => [u.id, u.fullName]));

    return NextResponse.json({
      success: true,
      data: orders.map((o) => ({
        id: o.id,
        orderNumber: o.orderNumber,
        customer: o.user,
        address: o.address,
        status: o.status,
        paymentStatus: o.paymentStatus,
        paymentMethod: o.paymentMethod,
        walletStatus:
          o.paymentMethod === "E_WALLET_MANUAL" || o.paymentMethod === "WALLET"
            ? o.payments[0]?.status || o.paymentStatus
            : null,
        subtotal: Number(o.subtotal),
        deliveryFee: Number(o.deliveryFee),
        discount: Number(o.discount),
        total: Number(o.total),
        itemsCount: o.items.reduce((acc, i) => acc + i.quantity, 0),
        lastUpdatedBy: o.lastUpdatedById ? touchedMap.get(o.lastUpdatedById) || "Admin" : null,
        createdAt: o.createdAt,
        updatedAt: o.updatedAt,
      })),
      summary: {
        totalCount,
        totalRevenue: Number(totalSumAgg._sum.total || 0),
        pendingCount,
        inKitchenCount: confirmedCount,
        deliveredCount,
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch admin orders.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
