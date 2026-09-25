import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { OrderStatus, PaymentStatus } from "@prisma/client";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();

    const existingOrder = await prisma.order.findUnique({ where: { id } });
    if (!existingOrder) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Order not found." },
        { status: 404 }
      );
    }

    const updateData: any = {};
    if (body.status && Object.values(OrderStatus).includes(body.status)) {
      updateData.status = body.status;
    }

    if (body.paymentStatus && Object.values(PaymentStatus).includes(body.paymentStatus)) {
      updateData.paymentStatus = body.paymentStatus;
    }

    const updatedOrder = await prisma.order.update({
      where: { id },
      data: updateData,
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        address: true,
        items: true,
        payments: true,
      },
    });

    return NextResponse.json({
      success: true,
      data: updatedOrder,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update order status." },
      { status: 500 }
    );
  }
}
