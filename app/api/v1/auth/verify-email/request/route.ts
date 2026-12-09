import { NextResponse } from "next/server";
import { getAuthUser, requireAuth } from "@/lib/middleware/authGuard";
import { sendVerificationCode } from "@/lib/modules/auth/verificationService";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  try {
    let authUser = getAuthUser(req);
    let userId = authUser?.userId;

    if (!userId) {
      // If not logged in, check if email is provided in body
      const body = await req.json().catch(() => ({}));
      if (body.email) {
        const dbUser = await prisma.user.findUnique({
          where: { email: String(body.email).toLowerCase() },
        });
        if (dbUser) {
          userId = dbUser.id;
        }
      }
    }

    if (!userId) {
      return NextResponse.json(
        { success: false, error: "UNAUTHORIZED", message: "User session or valid email required." },
        { status: 401 }
      );
    }

    await sendVerificationCode(userId, "SIGNUP_VERIFICATION");

    return NextResponse.json({
      success: true,
      message: "Verification code sent to your email.",
    });
  } catch (error: any) {
    if (error.message?.startsWith("COOLDOWN_ACTIVE:")) {
      const remainingSec = error.message.split(":")[1];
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

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to send code." },
      { status: 500 }
    );
  }
}
