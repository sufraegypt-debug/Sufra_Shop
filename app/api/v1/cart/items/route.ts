import { NextResponse } from "next/server";
import { getCartSession, GUEST_CART_COOKIE_NAME } from "@/lib/middleware/authGuard";
import { addItemToCart } from "@/lib/modules/cart/cartService";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const session = getCartSession(req);
    const userId = session.userId;
    let sessionId = session.sessionId;

    // Auto-generate session ID for guest if none provided
    if (!userId && !sessionId) {
      sessionId = `guest_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    }

    const body = await req.json();
    const cart = await addItemToCart(userId, sessionId, body);

    const response = NextResponse.json({
      success: true,
      data: cart,
    });

    if (!userId && sessionId) {
      response.headers.set("x-session-id", sessionId);
      response.cookies.set(GUEST_CART_COOKIE_NAME, sessionId, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        maxAge: 30 * 24 * 60 * 60,
        path: "/",
      });
    }

    return response;
  } catch (error: unknown) {
    const err = error as { message?: string };
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    if (err.message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product not found." },
        { status: 404 }
      );
    }

    if (err.message === "OUT_OF_STOCK") {
      return NextResponse.json(
        { success: false, error: "OUT_OF_STOCK", message: "Product ingredients are currently out of stock." },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: err.message || "Failed to add item to cart." },
      { status: 500 }
    );
  }
}
