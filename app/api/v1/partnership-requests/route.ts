import { NextResponse } from "next/server";
import { createPartnershipRequest } from "@/lib/modules/partnerships/partnershipService";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await createPartnershipRequest(body);

    return NextResponse.json({
      success: true,
      message: "Partnership request submitted successfully.",
      data: result,
    }, { status: 201 });
  } catch (error: any) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    if (error.message === "RATE_LIMIT_EXCEEDED") {
      return NextResponse.json(
        { success: false, error: "RATE_LIMIT_EXCEEDED", message: "Please wait a moment before submitting another partnership request." },
        { status: 429 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to submit partnership request." },
      { status: 500 }
    );
  }
}
