import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const user = await prisma.user.findUnique({
      where: { id: authUser.userId },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        avatarUrl: true,
        role: true,
        locale: true,
        adminLocale: true,
        twoFactorEnabled: true,
        sessionVersion: true,
        isActive: true,
        deletedAt: true,
        createdAt: true,
      },
    });

    if (!user || !user.isActive || user.deletedAt) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "User not found." },
        { status: 404 }
      );
    }

    if (authUser.sv !== undefined && authUser.sv !== user.sessionVersion) {
      return NextResponse.json(
        { success: false, error: "SESSION_REVOKED", message: "Session has been revoked." },
        { status: 401 }
      );
    }

    return NextResponse.json({
      success: true,
      data: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        phone: user.phone,
        avatarUrl: user.avatarUrl,
        role: user.role,
        locale: user.locale,
        adminLocale: user.adminLocale,
        twoFactorEnabled: user.twoFactorEnabled,
        createdAt: user.createdAt,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Internal error";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
