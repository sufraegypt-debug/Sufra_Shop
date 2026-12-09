import { NextResponse } from "next/server";
import { getProducts } from "@/lib/modules/products/productService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const categorySlug = searchParams.get("category") || undefined;
    const featuredParam = searchParams.get("featured");
    const search = searchParams.get("search") || undefined;

    const isFeatured = featuredParam === "true" ? true : featuredParam === "false" ? false : undefined;

    const products = await getProducts({ categorySlug, isFeatured, search });

    return NextResponse.json({
      success: true,
      count: products.length,
      data: products,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch products." },
      { status: 500 }
    );
  }
}
