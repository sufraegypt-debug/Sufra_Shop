import { NextResponse } from "next/server";
import { requireAdmin, requireAdminReAuth } from "@/lib/middleware/authGuard";
import {
  getAdminProductById,
  updateAdminProduct,
  deleteAdminProduct,
} from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const product = await getAdminProductById(id);

    if (!product) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: product,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch product details." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();

    const updated = await updateAdminProduct(id, body);

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: any) {
    if (error.message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update product." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminReAuth(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const deactivated = await deleteAdminProduct(id);

    return NextResponse.json({
      success: true,
      data: deactivated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to deactivate product." },
      { status: 500 }
    );
  }
}
