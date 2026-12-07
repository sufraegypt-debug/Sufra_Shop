import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const q = (searchParams.get("q") || "").trim();

    if (q.length < 2) {
      return NextResponse.json({
        success: true,
        data: { products: [], orders: [], ingredients: [], users: [] },
      });
    }

    const [products, orders, ingredients, users] = await Promise.all([
      prisma.product.findMany({
        where: {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 5,
        select: { id: true, name: true, slug: true, basePrice: true, isActive: true },
      }),
      prisma.order.findMany({
        where: {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { user: { fullName: { contains: q, mode: "insensitive" } } },
            { user: { email: { contains: q, mode: "insensitive" } } },
            { user: { phone: { contains: q, mode: "insensitive" } } },
          ],
        },
        take: 5,
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          orderNumber: true,
          total: true,
          status: true,
          user: { select: { fullName: true } },
        },
      }),
      prisma.ingredient.findMany({
        where: {
          name: { contains: q, mode: "insensitive" },
        },
        take: 5,
        select: { id: true, name: true, unit: true, stockQuantity: true },
      }),
      prisma.user.findMany({
        where: {
          OR: [
            { fullName: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q, mode: "insensitive" } },
          ],
        },
        take: 5,
        select: { id: true, fullName: true, email: true, role: true },
      }),
    ]);

    return NextResponse.json({
      success: true,
      data: {
        products: products.map((p) => ({
          id: p.id,
          title: p.name,
          subtitle: p.slug,
          meta: Number(p.basePrice),
          isActive: p.isActive,
        })),
        orders: orders.map((o) => ({
          id: o.id,
          title: `#${o.orderNumber}`,
          subtitle: o.user.fullName,
          meta: Number(o.total),
          status: o.status,
        })),
        ingredients: ingredients.map((i) => ({
          id: i.id,
          title: i.name,
          subtitle: `${Number(i.stockQuantity)} ${i.unit}`,
        })),
        users: users.map((u) => ({
          id: u.id,
          title: u.fullName,
          subtitle: u.email,
          role: u.role,
        })),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to search.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
