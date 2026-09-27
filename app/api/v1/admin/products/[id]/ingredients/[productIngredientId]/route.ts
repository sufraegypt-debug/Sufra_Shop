import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import {
  updateProductIngredientDetails,
  removeIngredientFromProduct,
} from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: Request,
  { params }: { params: Promise<{ id: string; productIngredientId: string }> }
) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { productIngredientId } = await params;
    const body = await req.json();

    const updated = await updateProductIngredientDetails(productIngredientId, {
      quantity: body.quantity,
      unit: body.unit,
      isRequired: body.isRequired,
    });

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update product ingredient." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: Request,
  { params }: { params: Promise<{ id: string; productIngredientId: string }> }
) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { productIngredientId } = await params;

    const result = await removeIngredientFromProduct(productIngredientId);

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to remove product ingredient." },
      { status: 500 }
    );
  }
}
