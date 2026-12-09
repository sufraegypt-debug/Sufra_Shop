import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { createAdminProduct } from "@/lib/modules/admin/adminService";
import { listCatalogueProducts, updateExtendedProduct } from "@/lib/modules/admin/catalogueService";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import type { RecordStatus } from "@prisma/client";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const CreateProductSchema = z.object({
  categoryId: z.string().min(1),
  name: z.string().min(2),
  nameEn: z.string().optional(),
  nameAr: z.string().nullable().optional(),
  slug: z.string().optional(),
  shortDescription: z.string().optional(),
  shortDescAr: z.string().nullable().optional(),
  description: z.string().optional(),
  longDescAr: z.string().nullable().optional(),
  basePrice: z.number().min(0),
  discountType: z.enum(["NONE", "PERCENTAGE", "FIXED"]).optional(),
  discountValue: z.number().min(0).optional(),
  prepTime: z.number().int().min(1).optional(),
  servingsDefault: z.number().int().min(1).optional(),
  sku: z.string().optional(),
  costPerUnitEgp: z.number().min(0).optional(),
  packagingCostEgp: z.number().min(0).optional(),
  isActive: z.boolean().optional(),
  recipeVideoUrl: z.string().optional(),
});

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "25", 10);
    const search = searchParams.get("search") || undefined;
    const categoryId = searchParams.get("categoryId") || undefined;
    const statusParam = (searchParams.get("status") || "ALL") as RecordStatus | "ALL";
    const missingArabic = searchParams.get("missingArabic") === "true";
    const missingImage = searchParams.get("missingImage") === "true";
    const lowMargin = searchParams.get("lowMargin") === "true";
    const sortBy = (searchParams.get("sortBy") || "createdAt") as
      | "createdAt"
      | "updatedAt"
      | "basePrice"
      | "name";
    const sortDir = (searchParams.get("sortDir") || "desc") as "asc" | "desc";

    const result = await listCatalogueProducts({
      page,
      limit,
      search,
      categoryId,
      status: statusParam,
      missingArabic,
      missingImage,
      lowMargin,
      sortBy,
      sortDir,
    });

    return NextResponse.json({
      success: true,
      data: result.items,
      summary: result.summary,
      pagination: result.pagination,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch admin products.";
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
    const parsed = CreateProductSchema.parse(body);

    const created = await createAdminProduct({
      categoryId: parsed.categoryId,
      name: parsed.nameEn || parsed.name,
      slug: parsed.slug,
      description: parsed.description,
      shortDescription: parsed.shortDescription,
      basePrice: parsed.basePrice,
      discountType: parsed.discountType,
      discountValue: parsed.discountValue,
      prepTime: parsed.prepTime,
      servingsDefault: parsed.servingsDefault,
      isActive: parsed.isActive,
      recipeVideoUrl: parsed.recipeVideoUrl,
    });

    const updated = await updateExtendedProduct(
      created.id,
      {
        nameEn: parsed.nameEn || parsed.name,
        nameAr: parsed.nameAr ?? null,
        shortDescEn: parsed.shortDescription ?? null,
        shortDescAr: parsed.shortDescAr ?? null,
        longDescEn: parsed.description ?? null,
        longDescAr: parsed.longDescAr ?? null,
        sku: parsed.sku ?? null,
        costPerUnitEgp: parsed.costPerUnitEgp ?? 0,
        packagingCostEgp: parsed.packagingCostEgp ?? 0,
      },
      { ...adminUser, req }
    );

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "PRODUCT_CREATE",
      entityType: "PRODUCT",
      entityId: created.id,
      afterJson: {
        name: updated.name,
        nameAr: updated.nameAr,
        basePrice: Number(updated.basePrice),
      },
      req,
    });

    return NextResponse.json({ success: true, data: updated }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Invalid product input.", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to create product.";
    if (message.startsWith("BELOW_COST_FLOOR")) {
      return NextResponse.json(
        { success: false, error: "BELOW_COST_FLOOR", message },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
