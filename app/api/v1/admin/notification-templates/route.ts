import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { ensureDefaultNotificationTemplates } from "@/lib/modules/notifications/pushService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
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
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch notification templates." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const adminUser = requireAdmin(req);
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
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to save notification template." },
      { status: 500 }
    );
  }
}
