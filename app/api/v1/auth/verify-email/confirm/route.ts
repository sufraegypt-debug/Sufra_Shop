import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/middleware/authGuard";
import { confirmVerificationCode } from "@/lib/modules/auth/verificationService";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { code, email } = body;

    if (!code || typeof code !== "string") {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Verification code is required." },
        { status: 400 }
      );
    }

    let authUser = getAuthUser(req);
    let userId = authUser?.userId;

    if (!userId && email) {
      const dbUser = await prisma.user.findUnique({
        where: { email: String(email).toLowerCase() },
      });
      if (dbUser) {
        userId = dbUser.id;
      }
    }

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "User session or email required to confirm code." },
        { status: 401 }
      );
    }

    await confirmVerificationCode(userId, code, "SIGNUP_VERIFICATION");

    return NextResponse.json({
      success: true,
      message: "Email address verified successfully!",
    });
  } catch (error: any) {
    if (error.message === "EXPIRED_OR_INVALID_CODE") {
      return NextResponse.json(
        { success: false, error: "EXPIRED_OR_INVALID_CODE", message: "Verification code is invalid or has expired." },
        { status: 400 }
      );
    }

    if (error.message === "MAX_ATTEMPTS_EXCEEDED") {
      return NextResponse.json(
        { success: false, error: "MAX_ATTEMPTS_EXCEEDED", message: "Maximum verification attempts exceeded. Please request a new code." },
        { status: 400 }
      );
    }

    if (error.message?.startsWith("INVALID_CODE:")) {
      const remainingAttempts = error.message.split(":")[1];
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_CODE",
          message: `Incorrect code. You have ${remainingAttempts} attempt(s) remaining.`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to confirm verification code." },
      { status: 500 }
    );
  }
}
