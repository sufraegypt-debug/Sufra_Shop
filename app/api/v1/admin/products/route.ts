import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { getAdminProducts, createAdminProduct } from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const search = searchParams.get("search") || undefined;
    const categoryId = searchParams.get("categoryId") || undefined;
    const isActiveParam = searchParams.get("isActive");
    const isActive = isActiveParam !== null ? isActiveParam === "true" : undefined;

    const result = await getAdminProducts({
      page,
      limit,
      search,
      categoryId,
      isActive,
    });

    return NextResponse.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch admin products." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();

    if (!body.name || !body.categoryId || typeof body.basePrice !== "number") {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Name, categoryId, and basePrice are required." },
        { status: 400 }
      );
    }

    const product = await createAdminProduct(body);

    return NextResponse.json({
      success: true,
      data: product,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to create product." },
      { status: 500 }
    );
  }
}
