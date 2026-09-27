import { NextResponse } from "next/server";
import { requireAdmin, requireAdminReAuth } from "@/lib/middleware/authGuard";
import { updateAdminIngredient, deleteAdminIngredient } from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();

    const updated = await updateAdminIngredient(id, body);

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update ingredient." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminReAuth(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;

    const deactivated = await deleteAdminIngredient(id);

    return NextResponse.json({
      success: true,
      data: deactivated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to deactivate ingredient." },
      { status: 500 }
    );
  }
}
