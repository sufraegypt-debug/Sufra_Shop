import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { savePushSubscription, removePushSubscription } from "@/lib/modules/notifications/pushService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const body = await req.json();
    const subscription = body.subscription || body;

    if (!subscription || !subscription.endpoint || !subscription.keys) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Valid PushSubscription object is required." },
        { status: 400 }
      );
    }

    const saved = await savePushSubscription(authUser.userId, subscription);
    return NextResponse.json({
      success: true,
      message: "Push subscription registered successfully.",
      data: saved,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to register push subscription." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    let endpoint: string | undefined;
    try {
      const body = await req.json();
      endpoint = body.endpoint;
    } catch (e) {}

    await removePushSubscription(authUser.userId, endpoint);

    return NextResponse.json({
      success: true,
      message: "Push subscription removed successfully.",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to remove push subscription." },
      { status: 500 }
    );
  }
}
