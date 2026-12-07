import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { getPendingEWalletVerifications } from "@/lib/modules/payments/eWalletService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const list = await getPendingEWalletVerifications();
    return NextResponse.json({
      success: true,
      data: list,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch pending e-wallet verifications.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
