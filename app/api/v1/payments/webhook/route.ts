import { NextResponse } from "next/server";
import { processPaymentWebhook } from "@/lib/modules/payments/paymentService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();

    if (!body.orderId || !body.status) {
      return NextResponse.json(
        { success: false, error: "BAD_REQUEST", message: "Missing required orderId or status in payload." },
        { status: 400 }
      );
    }

    const updatedOrder = await processPaymentWebhook({
      orderId: body.orderId,
      transactionId: body.transactionId || `tx_${Date.now()}`,
      provider: body.provider || "GENERIC_CARD",
      status: body.status,
    });

    return NextResponse.json({
      success: true,
      message: "Payment webhook processed successfully.",
      data: updatedOrder,
    });
  } catch (error: any) {
    if (error.message === "ORDER_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Order not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to process payment webhook." },
      { status: 500 }
    );
  }
}
