import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "20", 10)));
    const status = searchParams.get("status");
    const templateId = searchParams.get("templateId");

    const where: any = {};
    if (status) where.status = status;
    if (templateId) where.templateId = templateId;

    const [totalCount, items] = await Promise.all([
      prisma.sentEmail.count({ where }),
      prisma.sentEmail.findMany({
        where,
        skip: (page - 1) * limit,
        take: limit,
        orderBy: { createdAt: "desc" },
        include: {
          template: {
            select: { id: true, key: true, name: true, isSystem: true },
          },
          recipientUser: {
            select: { id: true, fullName: true, email: true },
          },
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: items,
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.ceil(totalCount / limit) || 1,
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch sent email logs." },
      { status: 500 }
    );
  }
}
