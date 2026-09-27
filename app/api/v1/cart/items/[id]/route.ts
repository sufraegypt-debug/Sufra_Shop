import { NextResponse } from "next/server";
import { getCartSession } from "@/lib/middleware/authGuard";
import { updateCartItem, removeCartItem } from "@/lib/modules/cart/cartService";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId, sessionId } = getCartSession(req);
    const body = await req.json();

    const cart = await updateCartItem(userId, sessionId, id, body.quantity);

    return NextResponse.json({
      success: true,
      data: cart,
    });
  } catch (error: any) {
    if (error.message === "ITEM_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Cart item not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update cart item." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const { userId, sessionId } = getCartSession(req);

    const cart = await removeCartItem(userId, sessionId, id);

    return NextResponse.json({
      success: true,
      data: cart,
    });
  } catch (error: any) {
    if (error.message === "ITEM_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Cart item not found." },
        { status: 404 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to remove cart item." },
      { status: 500 }
    );
  }
}
