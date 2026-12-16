import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { hasAdminCapability } from "@/lib/admin/roles";
import { getWalletApplication } from "@/lib/modules/wallet/walletApplicationService";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminUser = await requireAdminAccess(req, "users.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const canSeeFullNationalId = hasAdminCapability(adminUser.role, "users.write");
    const detail = await getWalletApplication(id, canSeeFullNationalId);

    return NextResponse.json({
      success: true,
      data: detail,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load wallet application.";
    if (message === "APPLICATION_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "APPLICATION_NOT_FOUND", message: "Wallet application not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
