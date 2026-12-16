import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { reviewWalletApplication } from "@/lib/modules/wallet/walletApplicationService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const ReviewSchema = z.object({
  decision: z.enum(["APPROVE", "REJECT", "SUSPEND"]),
  reason: z.string().optional(),
});

export async function POST(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  const adminUser = await requireAdminAccess(req, "users.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = ReviewSchema.parse(body);

    const result = await reviewWalletApplication({
      applicationId: id,
      decision: parsed.decision,
      reason: parsed.reason,
      admin: {
        userId: adminUser.userId,
        fullName: adminUser.fullName,
      },
      req,
    });

    return NextResponse.json({
      success: true,
      data: {
        status: result.application.status,
        walletStatus: result.wallet?.status || null,
        rejectionReason: result.application.rejectionReason ?? null,
      },
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    const message = error instanceof Error ? error.message : "Failed to review application.";

    if (message === "REJECTION_REASON_REQUIRED") {
      return NextResponse.json(
        {
          success: false,
          error: "REJECTION_REASON_REQUIRED",
          message: "A rejection reason of at least 5 characters is required.",
        },
        { status: 400 }
      );
    }
    if (message === "APPLICATION_NOT_FOUND" || message === "WALLET_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: message, message: "Application or wallet record not found." },
        { status: 404 }
      );
    }
    if (message === "WALLET_EXISTS") {
      return NextResponse.json(
        {
          success: false,
          error: "WALLET_EXISTS",
          message: "Customer already holds a different wallet.",
        },
        { status: 409 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
