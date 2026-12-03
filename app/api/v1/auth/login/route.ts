import { NextResponse } from "next/server";
import { loginUser } from "@/lib/modules/auth/authService";
import { getGuestCartSessionId, GUEST_CART_COOKIE_NAME } from "@/lib/middleware/authGuard";
import { mergeGuestCartToUser } from "@/lib/modules/cart/cartService";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await loginUser(body);

    const guestSessionId = getGuestCartSessionId(req);
    if (guestSessionId) {
      try {
        await mergeGuestCartToUser(guestSessionId, result.user.id);
      } catch (mergeErr) {
        console.error("Failed to merge guest cart on login:", mergeErr);
      }
    }

    const response = NextResponse.json({
      success: true,
      data: result.user,
      token: result.token,
    });

    const isAdmin = result.user.role === "ADMIN";
    response.cookies.set("sufra_token", result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: isAdmin ? 2 * 60 * 60 : 7 * 24 * 60 * 60,
      path: "/",
    });

    if (guestSessionId) {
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
    const message = error instanceof Error ? error.message : "Failed to log in.";
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    if (message === "INVALID_CREDENTIALS") {
      return NextResponse.json(
        { success: false, error: "INVALID_CREDENTIALS", message: "Invalid email or password." },
        { status: 401 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
