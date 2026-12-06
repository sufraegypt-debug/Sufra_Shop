import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { verifyEWalletPayment } from "@/lib/modules/payments/eWalletService";
import { InsufficientStockError } from "@/lib/modules/orders/stockService";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "orders.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const resolvedParams = await params;
    const paymentId = resolvedParams.id;
    const body = await req.json();

    const { action, rejectionReason } = body;
    if (action !== "APPROVE" && action !== "REJECT") {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Action must be 'APPROVE' or 'REJECT'." },
        { status: 400 }
      );
    }

    const updatedOrder = await verifyEWalletPayment(
      paymentId,
      action,
      rejectionReason,
      {
        userId: adminUser.userId,
        fullName: adminUser.fullName,
        req,
      }
    );

    return NextResponse.json({
      success: true,
      message: `Payment successfully ${
        action === "APPROVE" ? "approved and order confirmed" : "rejected and order cancelled"
      }.`,
      data: updatedOrder,
    });
  } catch (error: unknown) {
    if (error instanceof InsufficientStockError) {
      return NextResponse.json(
        {
          success: false,
          error: "OUT_OF_STOCK",
          message: `Insufficient stock for ${error.ingredientName} (need ${error.required}, available ${error.available}).`,
        },
        { status: 409 }
      );
    }

    const message = error instanceof Error ? error.message : "Failed to verify payment.";
    if (message === "REJECTION_REASON_REQUIRED") {
      return NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message: "A rejection reason is required.",
        },
        { status: 400 }
      );
    }
    if (message === "PAYMENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Payment record not found." },
        { status: 404 }
      );
    }
    if (message === "PAYMENT_ALREADY_PROCESSED") {
      return NextResponse.json(
        {
          success: false,
          error: "ALREADY_PROCESSED",
          message: "This payment has already been verified or processed.",
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
