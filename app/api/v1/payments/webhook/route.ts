import { NextResponse } from "next/server";
import { processPaymentWebhook } from "@/lib/modules/payments/paymentService";

export const dynamic = "force-dynamic";

async function handleWebhook(payload: unknown, signature: string | null) {
  try {
    const updatedOrder = await processPaymentWebhook(payload, signature);

    return NextResponse.json({
      success: true,
      message: "Payment webhook processed successfully.",
      data: updatedOrder,
    });
  } catch (error: unknown) {
    const errorMessage = error instanceof Error ? error.message : "";
    if (errorMessage === "ORDER_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Order not found." },
        { status: 404 }
      );
    }

    if (errorMessage === "INVALID_WEBHOOK_SIGNATURE") {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "Invalid webhook signature." },
        { status: 401 }
      );
    }

    if (errorMessage === "INVALID_WEBHOOK_PAYLOAD") {
      return NextResponse.json(
        { success: false, error: "BAD_REQUEST", message: "Invalid payment webhook payload." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: errorMessage || "Failed to process payment webhook." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  let payload: unknown;
  try {
    payload = JSON.parse(await req.text());
  } catch {
    return NextResponse.json(
      { success: false, error: "BAD_REQUEST", message: "Invalid payment webhook payload." },
      { status: 400 }
    );
  }

  return handleWebhook(payload, new URL(req.url).searchParams.get("hmac"));
}

export async function GET(req: Request) {
  const searchParams = new URL(req.url).searchParams;
  const payload = Object.fromEntries(
    [...searchParams.entries()].filter(([key]) => key !== "hmac")
  );
  return handleWebhook(payload, searchParams.get("hmac"));
}
