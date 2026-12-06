import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { invalidateProductsCache } from "@/lib/modules/products/productService";
import { RecordStatus, type Prisma } from "@prisma/client";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const CreateIngredientSchema = z.object({
  name: z.string().min(1),
  nameEn: z.string().optional(),
  nameAr: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  unit: z.string().min(1).default("g"),
  unitLabelEn: z.string().nullable().optional(),
  unitLabelAr: z.string().nullable().optional(),
  unitPriceEgp: z.number().min(0).default(0),
  stockQuantity: z.number().min(0).default(0),
  lowStockThreshold: z.number().min(0).default(100),
  shelfLifeDays: z.number().int().min(1).default(3),
  isActive: z.boolean().default(true),
});

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "25", 10)));
    const search = (searchParams.get("search") || "").trim();
    const filter = searchParams.get("filter") || "";
    const statusParam = searchParams.get("status");

    const where: Prisma.IngredientWhereInput = {
      status:
        statusParam && statusParam !== "ALL"
          ? (statusParam as RecordStatus)
          : { not: RecordStatus.DELETED },
    };

    if (search) {
      where.OR = [
        { name: { contains: search, mode: "insensitive" } },
        { nameAr: { contains: search, mode: "insensitive" } },
      ];
    }

    const allIngredients = await prisma.ingredient.findMany({
      where,
      orderBy: { name: "asc" },
      include: {
        productIngredients: {
          include: { product: { select: { id: true, name: true, nameAr: true } } },
        },
        _count: { select: { productIngredients: true, stockMovements: true } },
      },
    });

    const mapped = allIngredients.map((i) => {
      const stockQty = Number(i.stockQuantity);
      const threshold = Number(i.lowStockThreshold);
      const isOutOfStock = stockQty <= 0;
      const isLowStock = stockQty > 0 && stockQty <= threshold;
      const missingArabic = !i.nameAr || !i.unitLabelAr;

      return {
        id: i.id,
        name: i.nameEn || i.name,
        nameEn: i.nameEn || i.name,
        nameAr: i.nameAr,
        description: i.description,
        unit: i.unit,
        unitLabelEn: i.unitLabelEn || i.unit,
        unitLabelAr: i.unitLabelAr,
        unitPricePiasters: i.unitPricePiasters,
        unitPriceEgp: i.unitPricePiasters / 100,
        stockQuantity: stockQty,
        lowStockThreshold: threshold,
        shelfLifeDays: i.shelfLifeDays,
        imageUrl: i.imageUrl,
        isActive: i.isActive,
        status: i.status,
        isOutOfStock,
        isLowStock,
        missingArabic,
        productsCount: i._count.productIngredients,
        movementsCount: i._count.stockMovements,
        attachedProducts: i.productIngredients.map((pi) => pi.product),
        createdAt: i.createdAt,
        updatedAt: i.updatedAt,
      };
    });

    const filtered =
      filter === "low-stock"
        ? mapped.filter((i) => i.isLowStock || i.isOutOfStock)
        : filter === "missing-arabic"
        ? mapped.filter((i) => i.missingArabic)
        : mapped;

    const totalCount = filtered.length;
    const skip = (page - 1) * limit;
    const paged = filtered.slice(skip, skip + limit);

    return NextResponse.json({
      success: true,
      data: paged,
      summary: {
        total: mapped.length,
        active: mapped.filter((i) => i.status === "ACTIVE").length,
        lowStock: mapped.filter((i) => i.isLowStock).length,
        outOfStock: mapped.filter((i) => i.isOutOfStock).length,
        archived: mapped.filter((i) => i.status === "ARCHIVED").length,
      },
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch ingredients.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const parsed = CreateIngredientSchema.parse(body);

    const created = await prisma.ingredient.create({
      data: {
        name: parsed.nameEn || parsed.name,
        nameEn: parsed.nameEn || parsed.name,
        nameAr: parsed.nameAr || null,
        description: parsed.description || null,
        unit: parsed.unit,
        unitLabelEn: parsed.unitLabelEn || parsed.unit,
        unitLabelAr: parsed.unitLabelAr || null,
        unitPricePiasters: Math.round(parsed.unitPriceEgp * 100),
        stockQuantity: parsed.stockQuantity,
        lowStockThreshold: parsed.lowStockThreshold,
        shelfLifeDays: parsed.shelfLifeDays,
        isActive: parsed.isActive,
        status: parsed.isActive ? RecordStatus.ACTIVE : RecordStatus.INACTIVE,
      },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "INGREDIENT_CREATE",
      entityType: "INGREDIENT",
      entityId: created.id,
      afterJson: {
        name: created.name,
        nameAr: created.nameAr,
        unitPricePiasters: created.unitPricePiasters,
        stockQuantity: Number(created.stockQuantity),
      },
      req,
    });

    invalidateProductsCache();
    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to create ingredient.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
