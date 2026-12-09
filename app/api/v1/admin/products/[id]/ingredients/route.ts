import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { invalidateProductsCache } from "@/lib/modules/products/productService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const AttachSchema = z.object({
  ingredientId: z.string().min(1),
  quantity: z.number().min(0).optional(),
  defaultQuantity: z.number().min(0).optional(),
  minQuantity: z.number().min(0).optional(),
  maxQuantity: z.number().min(0).optional(),
  step: z.number().positive().optional(),
  unit: z.string().optional(),
  isRequired: z.boolean().optional(),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId } = await params;
    const body = await req.json();
    const parsed = AttachSchema.parse(body);

    const defQty = parsed.defaultQuantity ?? parsed.quantity ?? 1;
    const minQty = parsed.minQuantity ?? 0;
    const maxQty = parsed.maxQuantity ?? Math.max(defQty, minQty);
    const stepVal = parsed.step ?? 1;

    if (minQty > defQty || defQty > maxQty) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_BOUNDS",
          message: "Ensure min <= default <= max for ingredient quantity.",
        },
        { status: 400 }
      );
    }

    const ingredient = await prisma.ingredient.findUnique({
      where: { id: parsed.ingredientId },
    });
    if (!ingredient) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Ingredient not found." },
        { status: 404 }
      );
    }

    const existingCount = await prisma.productIngredient.count({ where: { productId } });

    const created = await prisma.productIngredient.create({
      data: {
        productId,
        ingredientId: parsed.ingredientId,
        quantity: defQty,
        defaultQuantity: defQty,
        minQuantity: minQty,
        maxQuantity: maxQty,
        step: stepVal,
        sortOrder: existingCount,
        unit: parsed.unit || ingredient.unit,
        isRequired: parsed.isRequired ?? true,
      },
      include: { ingredient: true },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "PRODUCT_INGREDIENT_ATTACH",
      entityType: "PRODUCT",
      entityId: productId,
      afterJson: {
        ingredientId: parsed.ingredientId,
        defaultQuantity: defQty,
        minQuantity: minQty,
        maxQuantity: maxQty,
        step: stepVal,
      },
      req,
    });

    invalidateProductsCache();
    return NextResponse.json({ success: true, data: created });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to attach ingredient.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
