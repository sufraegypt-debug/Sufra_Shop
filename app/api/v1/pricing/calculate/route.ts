import { NextResponse } from "next/server";
import { z, ZodError } from "zod";
import { calculateServerProductPrice } from "@/lib/modules/pricing/pricingService";

export const dynamic = "force-dynamic";

const CalculatePriceSchema = z.object({
  productId: z.string().min(1),
  quantities: z.record(z.string(), z.number()).optional(),
  selectedOptions: z
    .array(
      z.object({
        groupId: z.string().optional(),
        optionId: z.string().optional(),
      })
    )
    .optional(),
  clientSuppliedPriceEgp: z.number().optional(),
});

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const validated = CalculatePriceSchema.parse(body);

    const pricing = await calculateServerProductPrice(validated);

    return NextResponse.json({
      success: true,
      data: pricing,
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message: "Invalid pricing calculation request.",
          details: error.issues,
        },
        { status: 400 }
      );
    }

    const message = error instanceof Error ? error.message : "Failed to compute price.";
    if (message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
