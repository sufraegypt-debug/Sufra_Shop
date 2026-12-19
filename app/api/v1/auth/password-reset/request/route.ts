import { after, NextResponse } from "next/server";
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

    if (user) {
      after(async () => {
        try {
        await sendVerificationCode(user.id, "PASSWORD_RESET", reqLocale);
        } catch (error: unknown) {
          console.error("[PasswordReset] Request processing failed:", error);
        }
      });
    }

    return NextResponse.json({
      success: true,
      message: "If an account exists with that email, a password reset code has been sent.",
    });
  } catch (error: unknown) {
    console.error("[PasswordReset] Request failed:", error);
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: "Failed to process request." },
      { status: 500 }
    );
  }
}
