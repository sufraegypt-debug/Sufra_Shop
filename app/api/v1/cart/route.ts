import { NextResponse } from "next/server";
import { getCartSession, GUEST_CART_COOKIE_NAME } from "@/lib/middleware/authGuard";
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
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch cart.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  try {
    const { userId, sessionId } = getCartSession(req);
    await clearCart(userId, sessionId);

    const response = NextResponse.json({
      success: true,
      message: "Cart cleared successfully.",
    });

    if (!userId && sessionId) {
      response.cookies.set(GUEST_CART_COOKIE_NAME, "", {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 0,
        path: "/",
      });
    }

    return response;
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to clear cart.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
