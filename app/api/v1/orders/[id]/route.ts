import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { getOrderDetails } from "@/lib/modules/orders/orderService";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const { id } = await params;
    const order = await getOrderDetails(authUser.userId, id);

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
