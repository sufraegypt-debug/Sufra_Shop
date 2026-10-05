import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { getPendingEWalletVerifications } from "@/lib/modules/payments/eWalletService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const list = await getPendingEWalletVerifications();
    return NextResponse.json({
      success: true,
      data: list,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch pending e-wallet verifications." },
      { status: 500 }
    );
  }
}
