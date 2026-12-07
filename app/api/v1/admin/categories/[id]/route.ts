import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { invalidateProductsCache } from "@/lib/modules/products/productService";
import { RecordStatus } from "@prisma/client";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const UpdateCategorySchema = z.object({
  name: z.string().min(2).optional(),
  nameAr: z.string().nullable().optional(),
  description: z.string().nullable().optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED"]).optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateCategorySchema.parse(body);

    const existing = await prisma.category.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Category not found." },
        { status: 404 }
      );
    }

    const nextStatus = parsed.status ? (parsed.status as RecordStatus) : existing.status;

    const updated = await prisma.category.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name.trim() } : {}),
        ...(parsed.nameAr !== undefined ? { nameAr: parsed.nameAr || null } : {}),
        ...(parsed.description !== undefined ? { description: parsed.description || null } : {}),
        status: nextStatus,
        isActive: nextStatus === RecordStatus.ACTIVE,
        archivedAt: nextStatus === RecordStatus.ARCHIVED ? existing.archivedAt || new Date() : null,
      },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "CATEGORY_UPDATE",
      entityType: "CATEGORY",
      entityId: id,
      beforeJson: { name: existing.name, nameAr: existing.nameAr, status: existing.status },
      afterJson: { name: updated.name, nameAr: updated.nameAr, status: updated.status },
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
    const message = error instanceof Error ? error.message : "Failed to update category.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
