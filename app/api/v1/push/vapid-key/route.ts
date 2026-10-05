import { NextResponse } from "next/server";
import { getPublicVapidKey } from "@/lib/modules/notifications/pushService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const publicKey = getPublicVapidKey();
    return NextResponse.json({
      success: true,
      publicKey,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to retrieve public VAPID key." },
      { status: 500 }
    );
  }
}
