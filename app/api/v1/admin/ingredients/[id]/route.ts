import { NextResponse } from "next/server";
import { requireAdminAccess, requireAdminReAuth } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { hardDeleteIngredientWithGuard } from "@/lib/modules/admin/catalogueService";
import { invalidateProductsCache } from "@/lib/modules/products/productService";
import { RecordStatus } from "@prisma/client";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const UpdateIngredientSchema = z.object({
  name: z.string().min(1).optional(),
  nameEn: z.string().min(1).optional(),
  nameAr: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  unit: z.string().min(1).optional(),
  unitLabelEn: z.string().nullable().optional(),
  unitLabelAr: z.string().nullable().optional(),
  unitPriceEgp: z.number().min(0).optional(),
  unitPricePiasters: z.number().int().min(0).optional(),
  lowStockThreshold: z.number().min(0).optional(),
  shelfLifeDays: z.number().int().min(1).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
  isActive: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateIngredientSchema.parse(body);

    const existing = await prisma.ingredient.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Ingredient not found." },
        { status: 404 }
      );
    }

    const nextUnitPricePiasters =
      parsed.unitPricePiasters !== undefined
        ? parsed.unitPricePiasters
        : parsed.unitPriceEgp !== undefined
        ? Math.round(parsed.unitPriceEgp * 100)
        : existing.unitPricePiasters;

    const nextStatus: RecordStatus =
      parsed.status ??
      (parsed.isActive !== undefined
        ? parsed.isActive
          ? RecordStatus.ACTIVE
          : RecordStatus.INACTIVE
        : existing.status);

    const updated = await prisma.ingredient.update({
      where: { id },
      data: {
        ...(parsed.nameEn || parsed.name
          ? {
              name: (parsed.nameEn || parsed.name)!.trim(),
              nameEn: (parsed.nameEn || parsed.name)!.trim(),
            }
          : {}),
        ...(parsed.nameAr !== undefined ? { nameAr: parsed.nameAr || null } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description || null } : {}),
        ...(parsed.unit !== undefined ? { unit: parsed.unit } : {}),
        ...(parsed.unitLabelEn !== undefined ? { unitLabelEn: parsed.unitLabelEn || null } : {}),
        ...(parsed.unitLabelAr !== undefined ? { unitLabelAr: parsed.unitLabelAr || null } : {}),
        unitPricePiasters: nextUnitPricePiasters,
        ...(parsed.lowStockThreshold !== undefined
          ? { lowStockThreshold: parsed.lowStockThreshold }
          : {}),
        ...(parsed.shelfLifeDays !== undefined ? { shelfLifeDays: parsed.shelfLifeDays } : {}),
        status: nextStatus,
        isActive: nextStatus === RecordStatus.ACTIVE,
        archivedAt: nextStatus === RecordStatus.ARCHIVED ? existing.archivedAt || new Date() : null,
      },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action:
        existing.unitPricePiasters !== nextUnitPricePiasters
          ? "INGREDIENT_PRICE_UPDATE"
          : "INGREDIENT_UPDATE",
      entityType: "INGREDIENT",
      entityId: id,
      beforeJson: {
        name: existing.name,
        nameAr: existing.nameAr,
        unitPricePiasters: existing.unitPricePiasters,
        lowStockThreshold: Number(existing.lowStockThreshold),
        status: existing.status,
      },
      afterJson: {
        name: updated.name,
        nameAr: updated.nameAr,
        unitPricePiasters: updated.unitPricePiasters,
        lowStockThreshold: Number(updated.lowStockThreshold),
        status: updated.status,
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
    const message = error instanceof Error ? error.message : "Failed to update ingredient.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const capCheck = await requireAdminAccess(req, "catalogue.write");
  if (capCheck instanceof NextResponse) return capCheck;

  const reAuth = await requireAdminReAuth(req);
  if (reAuth instanceof NextResponse) return reAuth;

  try {
    const { id } = await params;
    let body: { typedConfirmation?: string; mode?: "ARCHIVE" | "HARD_DELETE" } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    if (body.mode === "ARCHIVE") {
      const archived = await prisma.ingredient.update({
        where: { id },
        data: {
          status: RecordStatus.ARCHIVED,
          isActive: false,
          archivedAt: new Date(),
        },
      });
      await logAdminAudit({
        adminUserId: capCheck.userId,
        adminName: capCheck.fullName,
        action: "INGREDIENT_ARCHIVE",
        entityType: "INGREDIENT",
        entityId: id,
        afterJson: { status: "ARCHIVED" },
        req,
      });
      invalidateProductsCache();
      return NextResponse.json({ success: true, data: archived });
    }

    const confirmation =
      body.typedConfirmation || req.headers.get("x-confirm-delete") || "";
    const res = await hardDeleteIngredientWithGuard(id, confirmation, { ...capCheck, req });
    return NextResponse.json({ success: true, data: res });
  } catch (error: unknown) {
    const err = error as Error & { code?: string; meta?: unknown };
    if (err.code === "HARD_DELETE_BLOCKED") {
      return NextResponse.json(
        { success: false, error: "HARD_DELETE_BLOCKED", message: err.message, meta: err.meta },
        { status: 409 }
      );
    }
    if (err.message === "TYPED_CONFIRMATION_MISMATCH") {
      return NextResponse.json(
        {
          success: false,
          error: "TYPED_CONFIRMATION_MISMATCH",
          message: "Please type the ingredient name or DELETE to confirm.",
        },
        { status: 400 }
      );
    }
    if (err.message === "INGREDIENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Ingredient not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: err.message },
      { status: 500 }
    );
  }
}
