import { NextResponse } from "next/server";
import { requireAdminAccess, requireAdminReAuth } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { deleteProductImageFromCloudinary } from "@/lib/modules/admin/adminService";
import { invalidateProductsCache } from "@/lib/modules/products/productService";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId, imageId } = await params;
    const body = await req.json();

    const existing = await prisma.productImage.findFirst({
      where: { id: imageId, productId },
    });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product image not found." },
        { status: 404 }
      );
    }

    if (body.isPrimary === true) {
      await prisma.productImage.updateMany({
        where: { productId },
        data: { isPrimary: false },
      });
      await prisma.product.update({
        where: { id: productId },
        data: { imageUrl: existing.imageUrl, updatedById: adminUser.userId },
      });
    }

    const updated = await prisma.productImage.update({
      where: { id: imageId },
      data: {
        ...(body.isPrimary !== undefined ? { isPrimary: Boolean(body.isPrimary) } : {}),
        ...(typeof body.displayOrder === "number" ? { displayOrder: body.displayOrder } : {}),
        ...(body.altEn !== undefined ? { altEn: body.altEn || null } : {}),
        ...(body.altAr !== undefined ? { altAr: body.altAr || null } : {}),
      },
    });

    invalidateProductsCache();
    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to update image.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  const capCheck = await requireAdminAccess(req, "catalogue.write");
  if (capCheck instanceof NextResponse) return capCheck;

  const reAuth = await requireAdminReAuth(req);
  if (reAuth instanceof NextResponse) return reAuth;

  try {
    const { id: productId, imageId } = await params;
    const result = await deleteProductImageFromCloudinary(productId, imageId);
    invalidateProductsCache();
    return NextResponse.json({ success: true, data: result });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete image.";
    if (message === "IMAGE_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product image not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
