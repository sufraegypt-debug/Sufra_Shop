import { NextResponse } from "next/server";
import { authenticateWithGoogle } from "@/lib/modules/auth/googleAuthService";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const result = await authenticateWithGoogle(body);

    const response = NextResponse.json({
      success: true,
      data: result.user,
      token: result.token,
    });

    response.cookies.set("sufra_token", result.token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      maxAge: 7 * 24 * 60 * 60,
      path: "/",
    });

    return response;
  } catch (error: any) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    if (error.message === "UNVERIFIED_GOOGLE_EMAIL_REJECTED") {
      return NextResponse.json(
        {
          success: false,
          error: "UNVERIFIED_EMAIL_REJECTED",
          message: "Cannot auto-link Google account because the email address is unverified.",
        },
        { status: 400 }
      );
    }

    if (error.message.startsWith("CRITICAL_SECURITY_ERROR")) {
      return NextResponse.json(
        { success: false, error: "SECURITY_VIOLATION", message: error.message },
        { status: 403 }
      );
    }

    return NextResponse.json(
      { success: false, error: "AUTH_FAILED", message: error.message || "Failed to authenticate with Google." },
      { status: 401 }
    );
  }
}
