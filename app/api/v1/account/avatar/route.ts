import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import {
  setUserAvatar,
  clearUserAvatar,
} from "@/lib/modules/account/accountService";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = [
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
];
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024;

export async function POST(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return NextResponse.json(
        {
          success: false,
          error: "MISSING_FILE",
          message: "Avatar image file is required.",
        },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_FILE_TYPE",
          message: "Only JPEG, PNG, and WebP images are allowed.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        {
          success: false,
          error: "FILE_TOO_LARGE",
          message: "Image size must not exceed 5 MB.",
        },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const { avatarUrl } = await setUserAvatar(authUser.userId, buffer);

    return NextResponse.json({
      success: true,
      data: { avatarUrl },
    });
  } catch (error: unknown) {
    const err = error as Error & { code?: string };
    if (err.message === "USER_NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          error: "FORBIDDEN",
          message: "Account is inactive or unavailable.",
        },
        { status: 403 }
      );
    }
    if (err.message === "IMAGE_TOO_LARGE_AFTER_OPT") {
      return NextResponse.json(
        {
          success: false,
          error: "FILE_TOO_LARGE",
          message: "Optimized image exceeds the 2 MB limit.",
        },
        { status: 400 }
      );
    }
    if (
      err.code === "IMAGE_DIMENSIONS_TOO_SMALL" ||
      err.message?.startsWith("IMAGE_DIMENSIONS_TOO_SMALL")
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "IMAGE_DIMENSIONS_TOO_SMALL",
          message: "Image dimensions must be at least 200x200 pixels.",
        },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_ERROR",
        message: "Failed to upload avatar.",
      },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const result = await clearUserAvatar(authUser.userId);
    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: unknown) {
    const err = error as Error;
    if (err.message === "USER_NOT_FOUND") {
      return NextResponse.json(
        {
          success: false,
          error: "FORBIDDEN",
          message: "Account is inactive or unavailable.",
        },
        { status: 403 }
      );
    }
    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_ERROR",
        message: "Failed to remove avatar.",
      },
      { status: 500 }
    );
  }
}
