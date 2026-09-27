import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { updateAdminOrderStatus } from "@/lib/modules/admin/adminService";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const order = await prisma.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        address: true,
        items: {
          include: {
            product: { select: { id: true, name: true, imageUrl: true } },
          },
        },
        payments: true,
      },
    });

    if (!order) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Order not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: order,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch order details." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();

    const updatedOrder = await updateAdminOrderStatus(id, {
      status: body.status,
      paymentStatus: body.paymentStatus,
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
