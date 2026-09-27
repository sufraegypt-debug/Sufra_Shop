import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { getAdminOrders } from "@/lib/modules/admin/adminService";
import { OrderStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "10", 10);
    const status = (searchParams.get("status") as OrderStatus) || undefined;
    const search = searchParams.get("search") || undefined;

    const result = await getAdminOrders({
      page,
      limit,
      status,
      search,
    });

    return NextResponse.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch admin orders." },
      { status: 500 }
    );
  }
}
