import { NextResponse } from "next/server";
import { getCategories } from "@/lib/modules/categories/categoryService";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const categories = await getCategories();
    return NextResponse.json({
      success: true,
      data: categories,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch categories." },
      { status: 500 }
    );
  }
}
