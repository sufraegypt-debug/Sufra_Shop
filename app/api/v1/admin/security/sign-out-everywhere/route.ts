import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { logAdminAudit } from "@/lib/modules/admin/auditService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const updated = await prisma.user.update({
      where: { id: adminUser.userId },
      data: { sessionVersion: { increment: 1 } },
      select: { sessionVersion: true },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "ADMIN_SIGN_OUT_EVERYWHERE",
      entityType: "USER",
      entityId: adminUser.userId,
      afterJson: { sessionVersion: updated.sessionVersion },
      req,
    });

    const response = NextResponse.json({
      success: true,
      message: "All active sessions signed out.",
    });
    response.cookies.set("sufra_token", "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 0,
      path: "/",
    });

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to sign out sessions.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
