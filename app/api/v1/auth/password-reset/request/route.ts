import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { sendVerificationCode } from "@/lib/modules/auth/verificationService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json();
    const { email, locale } = body;
    const reqLocale = locale === "en" ? "en" : locale === "ar" ? "ar" : undefined;

    if (!email || typeof email !== "string") {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Email is required." },
        { status: 400 }
      );
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await prisma.user.findUnique({
      where: { email: normalizedEmail },
    });

    // If user exists, trigger password reset verification code
    if (user) {
      try {
        await sendVerificationCode(user.id, "PASSWORD_RESET", reqLocale);
      } catch (err: unknown) {
        const errMsg = err instanceof Error ? err.message : "";
        if (errMsg.startsWith("COOLDOWN_ACTIVE:")) {
          const remainingSec = errMsg.split(":")[1];
          return NextResponse.json(
            {
              success: false,
              error: "COOLDOWN_ACTIVE",
              message: `Please wait ${remainingSec} seconds before requesting another reset code.`,
              remainingSeconds: parseInt(remainingSec, 10),
            },
            { status: 429 }
          );
        }
        if (errMsg.startsWith("EMAIL_DELIVERY_FAILED:")) {
          console.error("[PasswordReset] Delivery failed:", errMsg);
          return NextResponse.json(
            {
              success: false,
              error: "EMAIL_DELIVERY_FAILED",
              message: "Could not deliver the reset code email right now. Please try again shortly.",
            },
            { status: 502 }
          );
        }
        throw err;
      }
    }

    // Always return success message to prevent user enumeration
    return NextResponse.json({
      success: true,
      message: "If an account exists with that email, a password reset code has been sent.",
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to process request.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
