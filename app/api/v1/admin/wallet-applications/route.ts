import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { listWalletApplications } from "@/lib/modules/wallet/walletApplicationService";
import { WalletApplicationStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "users.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const statusParam = searchParams.get("status");
    const limitParam = Number(searchParams.get("limit") || "50");

    let status: WalletApplicationStatus | undefined;
    if (
      statusParam === WalletApplicationStatus.PENDING ||
      statusParam === WalletApplicationStatus.APPROVED ||
      statusParam === WalletApplicationStatus.REJECTED
    ) {
      status = statusParam;
    }

    const rows = await listWalletApplications({
      status,
      limit: Number.isFinite(limitParam) ? limitParam : 50,
    });

    return NextResponse.json({
      success: true,
      data: rows,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load wallet applications.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
