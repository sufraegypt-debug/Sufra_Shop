import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();

    const existingIngredient = await prisma.ingredient.findUnique({ where: { id } });
    if (!existingIngredient) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Ingredient not found." },
        { status: 404 }
      );
    }

    const updateData: any = {};
    if (typeof body.stockQuantity === "number") {
      updateData.stockQuantity = body.stockQuantity;
    }

    if (typeof body.shelfLifeDays === "number") {
      updateData.shelfLifeDays = body.shelfLifeDays;
    }

    if (typeof body.isActive === "boolean") {
      updateData.isActive = body.isActive;
    }

    const updatedIngredient = await prisma.ingredient.update({
      where: { id },
      data: updateData,
    });

    return NextResponse.json({
      success: true,
      data: updatedIngredient,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update ingredient." },
      { status: 500 }
    );
  }
}
