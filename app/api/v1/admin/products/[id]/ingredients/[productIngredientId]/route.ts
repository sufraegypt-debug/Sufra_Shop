import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { invalidateProductsCache } from "@/lib/modules/products/productService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const UpdatePISchema = z.object({
  defaultQuantity: z.number().min(0).optional(),
  quantity: z.number().min(0).optional(),
  minQuantity: z.number().min(0).optional(),
  maxQuantity: z.number().min(0).optional(),
  step: z.number().positive().optional(),
  sortOrder: z.number().int().min(0).optional(),
  unit: z.string().optional(),
  isRequired: z.boolean().optional(),
});

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; productIngredientId: string }> }
) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId, productIngredientId } = await params;
    const body = await req.json();
    const parsed = UpdatePISchema.parse(body);

    const existing = await prisma.productIngredient.findFirst({
      where: { id: productIngredientId, productId },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product ingredient link not found." },
        { status: 404 }
      );
    }

    const nextDefault =
      parsed.defaultQuantity ?? parsed.quantity ?? Number(existing.defaultQuantity);
    const nextMin = parsed.minQuantity ?? Number(existing.minQuantity);
    const nextMax = parsed.maxQuantity ?? Number(existing.maxQuantity);
    const nextStep = parsed.step ?? Number(existing.step);

    if (nextMin > nextDefault || nextDefault > nextMax) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_BOUNDS",
          message: "Ensure min <= default <= max for ingredient quantity.",
        },
        { status: 400 }
      );
    }

    const updated = await prisma.productIngredient.update({
      where: { id: productIngredientId },
      data: {
        quantity: nextDefault,
        defaultQuantity: nextDefault,
        minQuantity: nextMin,
        maxQuantity: nextMax,
        step: nextStep,
        ...(parsed.sortOrder !== undefined ? { sortOrder: parsed.sortOrder } : {}),
        ...(parsed.unit !== undefined ? { unit: parsed.unit } : {}),
        ...(parsed.isRequired !== undefined ? { isRequired: parsed.isRequired } : {}),
      },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "PRODUCT_INGREDIENT_UPDATE",
      entityType: "PRODUCT",
      entityId: productId,
      beforeJson: {
        productIngredientId,
        defaultQuantity: Number(existing.defaultQuantity),
        minQuantity: Number(existing.minQuantity),
        maxQuantity: Number(existing.maxQuantity),
        step: Number(existing.step),
      },
      afterJson: {
        productIngredientId,
        defaultQuantity: nextDefault,
        minQuantity: nextMin,
        maxQuantity: nextMax,
        step: nextStep,
      },
      req,
    });

    invalidateProductsCache();
    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to update ingredient bounds.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; productIngredientId: string }> }
) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId, productIngredientId } = await params;

    const existing = await prisma.productIngredient.findFirst({
      where: { id: productIngredientId, productId },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product ingredient link not found." },
        { status: 404 }
      );
    }

    await prisma.productIngredient.delete({ where: { id: productIngredientId } });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "PRODUCT_INGREDIENT_DETACH",
      entityType: "PRODUCT",
      entityId: productId,
      beforeJson: existing,
      req,
    });

    invalidateProductsCache();
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to detach ingredient.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
