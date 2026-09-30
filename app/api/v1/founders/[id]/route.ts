import { NextResponse } from "next/server";
import { getFounderById } from "@/lib/modules/founders/founderService";

export const dynamic = "force-dynamic";

export async function GET(
  req: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const founder = await getFounderById(id);

    if (!founder) {
      return NextResponse.json(
        {
          success: false,
          error: "NOT_FOUND",
          message: `Founder with ID '${id}' not found.`,
        },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: founder,
    });
  } catch (error: any) {
    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_ERROR",
        message: error.message || "Failed to fetch founder.",
      },
      { status: 500 }
    );
  }
}
