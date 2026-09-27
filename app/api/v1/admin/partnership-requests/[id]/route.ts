import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { updateAdminPartnershipRequestStatus } from "@/lib/modules/admin/adminService";
import { PartnershipRequestStatus } from "@prisma/client";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();

    if (!body.status || !Object.values(PartnershipRequestStatus).includes(body.status)) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Valid status is required." },
        { status: 400 }
      );
    }

    const updated = await updateAdminPartnershipRequestStatus(id, body.status);

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update partnership request status." },
      { status: 500 }
    );
  }
}
