import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { updateAddress, deleteAddress } from "@/lib/modules/addresses/addressService";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const { id } = await params;
    const body = await req.json();

    const address = await updateAddress(authUser.userId, id, body);

    return NextResponse.json({
      success: true,
      data: address,
    });
  } catch (error: any) {
    if (error.message === "ADDRESS_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Address not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update address." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const { id } = await params;
    await deleteAddress(authUser.userId, id);

    return NextResponse.json({
      success: true,
      message: "Address deleted successfully.",
    });
  } catch (error: any) {
    if (error.message === "ADDRESS_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Address not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to delete address." },
      { status: 500 }
    );
  }
}
