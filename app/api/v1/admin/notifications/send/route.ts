import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { sendPushCampaign } from "@/lib/modules/notifications/pushService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "marketing.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const { templateId, audience, scheduledAt } = body;

    if (!templateId || !audience || !audience.type) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "templateId and audience configuration are required." },
        { status: 400 }
      );
    }

    const result = await sendPushCampaign({
      templateId,
      audience,
      scheduledAt,
    });

    return NextResponse.json(result);
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to send push notifications.";
    if (message === "TEMPLATE_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Notification template not found." },
        { status: 404 }
      );
    }

    if (message === "SYSTEM_TEMPLATE_NOT_ALLOWED") {
      return NextResponse.json(
        {
          success: false,
          error: "SYSTEM_TEMPLATE_NOT_ALLOWED",
          message: "System transactional templates cannot be manually dispatched in campaign blasts.",
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
