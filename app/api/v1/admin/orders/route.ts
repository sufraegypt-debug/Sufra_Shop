import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const orders = await prisma.order.findMany({
      include: {
        user: { select: { id: true, fullName: true, email: true, phone: true } },
        address: true,
        items: true,
        payments: true,
      },
      orderBy: { createdAt: "desc" },
    });

    return NextResponse.json({
      success: true,
      count: orders.length,
      data: orders,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch orders." },
      { status: 500 }
    );
  }
}
