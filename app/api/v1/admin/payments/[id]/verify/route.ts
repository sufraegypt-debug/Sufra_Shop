import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { verifyEWalletPayment } from "@/lib/modules/payments/eWalletService";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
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

    const updatedOrder = await verifyEWalletPayment(paymentId, action, rejectionReason);

    return NextResponse.json({
      success: true,
      message: `Payment successfully ${action === "APPROVE" ? "approved & order confirmed" : "rejected & order cancelled"}.`,
      data: updatedOrder,
    });
  } catch (error: any) {
    if (error.message === "PAYMENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Payment record not found." },
        { status: 404 }
      );
    }

    if (error.message === "PAYMENT_ALREADY_PROCESSED") {
      return NextResponse.json(
        { success: false, error: "ALREADY_PROCESSED", message: "This payment has already been verified or processed." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to verify e-wallet payment." },
      { status: 500 }
    );
  }
}
