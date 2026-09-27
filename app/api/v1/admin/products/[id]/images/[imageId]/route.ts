import { NextResponse } from "next/server";
import { requireAdmin, requireAdminReAuth } from "@/lib/middleware/authGuard";
import {
  updateProductImageDetails,
  deleteProductImageFromCloudinary,
} from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId, imageId } = await params;
    const body = await req.json();

    const updated = await updateProductImageDetails(productId, imageId, {
      isPrimary: body.isPrimary,
      displayOrder: body.displayOrder,
    });

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: any) {
    if (error.message === "IMAGE_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product image not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update image." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; imageId: string }> }
) {
  const adminUser = await requireAdminReAuth(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId, imageId } = await params;

    const result = await deleteProductImageFromCloudinary(productId, imageId);

    return NextResponse.json({
      success: true,
      message: "Image deleted successfully.",
      data: result,
    });
  } catch (error: any) {
    if (error.message === "IMAGE_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product image not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to delete image." },
      { status: 500 }
    );
  }
}
