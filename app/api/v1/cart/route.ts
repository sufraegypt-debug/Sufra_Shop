import { NextResponse } from "next/server";
import { getCartSession } from "@/lib/middleware/authGuard";
import { getCartDetails, clearCart } from "@/lib/modules/cart/cartService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  try {
    const { userId, sessionId } = getCartSession(req);

    if (!userId && !sessionId) {
      return NextResponse.json({
        success: true,
        data: {
          items: [],
          itemCount: 0,
          subtotal: 0,
          deliveryFee: 25.0,
          total: 0,
        },
      });
    }

    const cart = await getCartDetails(userId, sessionId);

    return NextResponse.json({
      success: true,
      data: cart,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch cart." },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { userId, sessionId } = getCartSession(req);
    await clearCart(userId, sessionId);

    return NextResponse.json({
      success: true,
      message: "Cart cleared successfully.",
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to clear cart." },
      { status: 500 }
    );
  }
}
