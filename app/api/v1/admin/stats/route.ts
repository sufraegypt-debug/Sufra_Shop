import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { getAdminDashboardStats } from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const stats = await getAdminDashboardStats();
    return NextResponse.json({
      success: true,
      data: stats,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch dashboard stats." },
      { status: 500 }
    );
  }
}
