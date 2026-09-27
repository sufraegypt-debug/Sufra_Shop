import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import bcrypt from "bcryptjs";
import { confirmVerificationCode } from "@/lib/modules/auth/verificationService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, code, newPassword } = body;

    if (!email || !code || !newPassword) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Email, code, and newPassword are required." },
        { status: 400 }
      );
    }

    if (typeof newPassword !== "string" || newPassword.length < 6) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "New password must be at least 6 characters long." },
        { status: 400 }
      );
    }

    const normalizedEmail = String(email).toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    if (!user) {
      return NextResponse.json(
        { success: false, error: "USER_NOT_FOUND", message: "Account not found." },
        { status: 404 }
      );
    }

    // Confirm verification code for PASSWORD_RESET
    await confirmVerificationCode(user.id, String(code), "PASSWORD_RESET");

    // Hash new password and update user record
    const newPasswordHash = await bcrypt.hash(newPassword, 10);
    await prisma.user.update({
      where: { id: user.id },
      data: { passwordHash: newPasswordHash },
    });

    return NextResponse.json({
      success: true,
      message: "Password reset successfully. You can now log in with your new password.",
    });
  } catch (error: any) {
    if (error.message === "EXPIRED_OR_INVALID_CODE") {
      return NextResponse.json(
        { success: false, error: "EXPIRED_OR_INVALID_CODE", message: "Reset code is invalid or has expired." },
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
          message: `Incorrect reset code. You have ${remainingAttempts} attempt(s) remaining.`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to reset password." },
      { status: 500 }
    );
  }
}
