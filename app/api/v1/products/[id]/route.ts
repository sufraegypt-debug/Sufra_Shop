import { NextResponse } from "next/server";
import { getProductByIdOrSlug } from "@/lib/modules/products/productService";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const product = await getProductByIdOrSlug(id);

    if (!product) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: `Product with identifier '${id}' not found.` },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: product,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch product." },
      { status: 500 }
    );
  }
}
