import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { attachIngredientToProduct } from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId } = await params;
    const body = await req.json();

    if (!body.ingredientId || typeof body.quantity !== "number") {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "ingredientId and quantity are required." },
        { status: 400 }
      );
    }

    const attached = await attachIngredientToProduct(productId, {
      ingredientId: body.ingredientId,
      quantity: body.quantity,
      unit: body.unit,
      isRequired: body.isRequired,
    });

    return NextResponse.json({
      success: true,
      data: attached,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to attach ingredient." },
      { status: 500 }
    );
  }
}
