import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { getWalletState } from "@/lib/modules/wallet/walletService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const state = await getWalletState(authUser.userId);
    return NextResponse.json({
      success: true,
      data: state,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load wallet state.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
