import { NextResponse } from "next/server";
import { authenticateWithGoogle } from "@/lib/modules/auth/googleAuthService";
import { getGuestCartSessionId, GUEST_CART_COOKIE_NAME } from "@/lib/middleware/authGuard";
import { mergeGuestCartToUser } from "@/lib/modules/cart/cartService";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await authenticateWithGoogle(body);

    const guestSessionId = getGuestCartSessionId(req);
    if (guestSessionId) {
      try {
        await mergeGuestCartToUser(guestSessionId, result.user.id);
      } catch (mergeErr) {
        console.error("Failed to merge guest cart on Google auth:", mergeErr);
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
    const message = error instanceof Error ? error.message : "Failed to authenticate with Google.";
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    if (message === "UNVERIFIED_GOOGLE_EMAIL_REJECTED") {
      return NextResponse.json(
        {
          success: false,
          error: "UNVERIFIED_EMAIL_REJECTED",
          message: "Cannot auto-link Google account because the email address is unverified.",
        },
        { status: 400 }
      );
    }

    if (message.startsWith("CRITICAL_SECURITY_ERROR")) {
      return NextResponse.json(
        { success: false, error: "SECURITY_VIOLATION", message },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { success: false, error: "AUTH_FAILED", message },
      { status: 401 }
    );
  }
}
