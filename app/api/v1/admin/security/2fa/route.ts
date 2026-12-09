import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import {
  generateTotpSecret,
  verifyTotpCode,
  buildTotpUri,
} from "@/lib/modules/auth/totpService";
import { logAdminAudit } from "@/lib/modules/admin/auditService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  if (!["ADMIN", "OWNER", "MANAGER"].includes(adminUser.role)) {
    return NextResponse.json(
      {
        success: false,
        error: "FORBIDDEN",
        message: "Two-factor setup is only for Owner/Manager accounts.",
      },
      { status: 403 }
    );
  }

  try {
    const body = await req.json();
    const action = body.action as "SETUP" | "ENABLE" | "DISABLE";

    const dbUser = await prisma.user.findUnique({ where: { id: adminUser.userId } });
    if (!dbUser) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "User not found." },
        { status: 404 }
      );
    }

    if (action === "SETUP") {
      const secret = generateTotpSecret();
      await prisma.user.update({
        where: { id: dbUser.id },
        data: { twoFactorSecret: secret },
      });

      return NextResponse.json({
        success: true,
        data: {
          secret,
          otpauthUri: buildTotpUri(secret, dbUser.email),
        },
      });
    }

    if (action === "ENABLE") {
      const code = String(body.code || "");
      if (!dbUser.twoFactorSecret) {
        return NextResponse.json(
          { success: false, error: "SETUP_REQUIRED", message: "Initiate 2FA setup first." },
          { status: 400 }
        );
      }
      if (!verifyTotpCode(dbUser.twoFactorSecret, code)) {
        return NextResponse.json(
          { success: false, error: "INVALID_TOTP_CODE", message: "Invalid 6-digit code." },
          { status: 400 }
        );
      }

      await prisma.user.update({
        where: { id: dbUser.id },
        data: { twoFactorEnabled: true },
      });

      await logAdminAudit({
        adminUserId: dbUser.id,
        adminName: dbUser.fullName,
        action: "ADMIN_2FA_ENABLED",
        entityType: "USER",
        entityId: dbUser.id,
        req,
      });

      return NextResponse.json({ success: true, data: { twoFactorEnabled: true } });
    }

    if (action === "DISABLE") {
      const code = String(body.code || "");
      if (dbUser.twoFactorSecret && !verifyTotpCode(dbUser.twoFactorSecret, code)) {
        return NextResponse.json(
          { success: false, error: "INVALID_TOTP_CODE", message: "Invalid 6-digit code." },
          { status: 400 }
        );
      }

      await prisma.user.update({
        where: { id: dbUser.id },
        data: { twoFactorEnabled: false, twoFactorSecret: null },
      });

      await logAdminAudit({
        adminUserId: dbUser.id,
        adminName: dbUser.fullName,
        action: "ADMIN_2FA_DISABLED",
        entityType: "USER",
        entityId: dbUser.id,
        req,
      });

      return NextResponse.json({ success: true, data: { twoFactorEnabled: false } });
    }

    return NextResponse.json(
      { success: false, error: "VALIDATION_ERROR", message: "Invalid 2FA action." },
      { status: 400 }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "2FA update failed.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

