import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { ensureDefaultNotificationTemplates } from "@/lib/modules/notifications/pushService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    await ensureDefaultNotificationTemplates();
    const templates = await prisma.notificationTemplate.findMany({
      orderBy: [{ isSystem: "desc" }, { createdAt: "desc" }],
    });

    return NextResponse.json({
      success: true,
      data: templates,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch notification templates.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "marketing.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const { id, key, title, body: templateBody, isSystem } = body;

    if (!key || !title || !templateBody) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "key, title, and body are required." },
        { status: 400 }
      );
    }

    if (id) {
      const updated = await prisma.notificationTemplate.update({
        where: { id },
        data: {
          title,
          body: templateBody,
          ...(isSystem !== undefined ? { isSystem } : {}),
        },
      });

      return NextResponse.json({
        success: true,
        message: "Notification template updated.",
        data: updated,
      });
    }

    const created = await prisma.notificationTemplate.create({
      data: {
        key: key.toUpperCase().trim(),
        title,
        body: templateBody,
        isSystem: isSystem || false,
      },
    });

    return NextResponse.json({
      success: true,
      message: "Notification template created.",
      data: created,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to save notification template.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
