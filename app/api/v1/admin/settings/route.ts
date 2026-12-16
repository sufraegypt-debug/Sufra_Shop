import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { getEmailSenderSettings, getResendClient } from "@/lib/modules/notifications/emailService";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const UpdateSettingsSchema = z.object({
  transactionalFromEmail: z.string().email().optional(),
  transactionalFromName: z.string().min(1).optional(),
  transactionalReplyTo: z.string().email().optional(),
  marketingFromEmail: z.string().email().optional(),
  marketingFromName: z.string().min(1).optional(),
  dmarcPolicy: z.string().min(5).optional(),
  supportDomainVerified: z.boolean().optional(),
  helloDomainVerified: z.boolean().optional(),
});

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const settings = await getEmailSenderSettings();

    // Also inspect live Resend domains if permitted
    let resendDomains: Array<{ name: string; status: string }> = [];
    try {
      const domRes = await getResendClient().domains.list();
      if (domRes.data && Array.isArray(domRes.data.data)) {
        resendDomains = domRes.data.data.map((d) => ({
          name: d.name,
          status: d.status,
        }));
      }
    } catch {
      // restricted API key or offline fallback
    }

    return NextResponse.json({
      success: true,
      data: {
        ...settings,
        resendDomains,
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load settings.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request) {
  const adminUser = await requireAdminAccess(req, "settings.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const parsed = UpdateSettingsSchema.parse(body);

    const before = await getEmailSenderSettings();
    const updated = await prisma.appSettings.upsert({
      where: { id: "default" },
      update: parsed,
      create: {
        id: "default",
        ...before,
        ...parsed,
      },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "SETTINGS_EMAIL_UPDATE",
      entityType: "SETTINGS",
      entityId: "default",
      beforeJson: before,
      afterJson: updated,
      req,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to save settings.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
