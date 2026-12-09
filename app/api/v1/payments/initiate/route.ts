import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { initiatePaymobPayment } from "@/lib/modules/payments/paymobService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const body = await req.json();
    const { orderId } = body;

    if (!orderId) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "orderId is required." },
        { status: 400 }
      );
    }

    const result = await initiatePaymobPayment({
      orderId,
      userId: authUser.userId,
    });

    if (!result.available) {
      return NextResponse.json(
        {
          success: false,
          error: "PAYMENT_GATEWAY_UNAVAILABLE",
          message: result.message || "Card payment is temporarily unavailable. Please select Cash on Delivery or E-Wallet.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    if (error.message === "ORDER_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Order not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to initiate card payment." },
      { status: 500 }
    );
  }
}
