import { NextResponse } from "next/server";
import { getPartnershipTypes } from "@/lib/modules/partnerships/partnershipService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const types = await getPartnershipTypes();
    return NextResponse.json({
      success: true,
      count: types.length,
      data: types,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch partnership types." },
      { status: 500 }
    );
  }
}
