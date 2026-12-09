import { NextResponse } from "next/server";
import { getFounders } from "@/lib/modules/founders/founderService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const founders = await getFounders();
    return NextResponse.json({
      success: true,
      count: founders.length,
      data: founders,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_ERROR",
        message: error.message || "Failed to fetch founders.",
      },
      { status: 500 }
    );
  }
}
