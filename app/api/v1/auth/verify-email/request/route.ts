import { NextResponse } from "next/server";
import { getAuthUser } from "@/lib/middleware/authGuard";
import { sendVerificationCode } from "@/lib/modules/auth/verificationService";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    const body = await req.json().catch(() => ({}));
    const reqLocale = body.locale === "en" ? "en" : body.locale === "ar" ? "ar" : undefined;

    const authUser = getAuthUser(req);
    let userId = authUser?.userId;

    if (!userId && body.email) {
      const dbUser = await prisma.user.findUnique({
        where: { email: String(body.email).toLowerCase().trim() },
      });
      if (dbUser) {
        userId = dbUser.id;
      }
    }

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "User session or valid email required." },
        { status: 401 }
      );
    }

    await sendVerificationCode(userId, "SIGNUP_VERIFICATION", reqLocale);

    return NextResponse.json({
      success: true,
      message: "Verification code sent to your email.",
    });
  } catch (error: unknown) {
    const errMsg = error instanceof Error ? error.message : "";
    if (errMsg.startsWith("COOLDOWN_ACTIVE:")) {
      const remainingSec = errMsg.split(":")[1];
      return NextResponse.json(
        {
          success: false,
          error: "COOLDOWN_ACTIVE",
          message: `Please wait ${remainingSec} seconds before requesting a new code.`,
          remainingSeconds: parseInt(remainingSec, 10),
        },
        { status: 429 }
      );
    }

    if (errMsg.startsWith("EMAIL_DELIVERY_FAILED:")) {
      return NextResponse.json(
        {
          success: false,
          error: "EMAIL_DELIVERY_FAILED",
          message: "Could not deliver the verification email right now. Please try again shortly.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: errMsg || "Failed to send code." },
      { status: 500 }
    );
  }
}
