import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import {
  submitWalletApplication,
  MIN_ID_IMAGE_BYTES,
  MAX_ID_IMAGE_BYTES,
} from "@/lib/modules/wallet/walletApplicationService";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES: Record<string, string> = {
  "image/jpeg": "jpg",
  "image/jpg": "jpg",
  "image/png": "png",
  "image/webp": "webp",
};

function validateImageFile(
  file: FormDataEntryValue | null,
  side: "front" | "back"
): { ok: true; file: File; format: string } | { ok: false; response: NextResponse } {
  if (!(file instanceof File)) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message: `Both front and back ID card photos are required (missing ${side}).`,
        },
        { status: 400 }
      ),
    };
  }

  const format = ALLOWED_MIME_TYPES[file.type];
  if (!format) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message: `Invalid ${side} image type. Use JPEG, PNG, or WebP.`,
        },
        { status: 400 }
      ),
    };
  }

  if (file.size < MIN_ID_IMAGE_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message: `The ${side} image is too small to read clearly (minimum 300 KB).`,
        },
        { status: 400 }
      ),
    };
  }

  if (file.size > MAX_ID_IMAGE_BYTES) {
    return {
      ok: false,
      response: NextResponse.json(
        {
          success: false,
          error: "FILE_TOO_LARGE",
          message: `The ${side} image exceeds the 8 MB limit.`,
        },
        { status: 413 }
      ),
    };
  }

  return { ok: true, file, format };
}

export async function POST(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const formData = await req.formData();

    const frontCheck = validateImageFile(formData.get("front"), "front");
    if (!frontCheck.ok) return frontCheck.response;

    const backCheck = validateImageFile(formData.get("back"), "back");
    if (!backCheck.ok) return backCheck.response;

    const fullName = String(formData.get("fullName") || "");
    const phone = String(formData.get("phone") || "");
    const nationalId = String(formData.get("nationalId") || "");
    const governorate = String(formData.get("governorate") || "");
    const area = String(formData.get("area") || "");
    const street = String(formData.get("street") || "");
    const consent = String(formData.get("consent") || "") === "true";

    const [frontBuf, backBuf] = await Promise.all([
      frontCheck.file.arrayBuffer().then((b) => Buffer.from(b)),
      backCheck.file.arrayBuffer().then((b) => Buffer.from(b)),
    ]);

    const result = await submitWalletApplication({
      userId: authUser.userId,
      fullName,
      phone,
      nationalId,
      governorate,
      area,
      street,
      consent,
      front: { buffer: frontBuf, format: frontCheck.format },
      back: { buffer: backBuf, format: backCheck.format },
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message: "Please check your submitted details.",
          details: error.issues,
        },
        { status: 400 }
      );
    }

    const message = error instanceof Error ? error.message : "Failed to submit wallet application.";

    if (
      message === "INVALID_NATIONAL_ID" ||
      message === "IMAGE_TOO_SMALL" ||
      message === "IMAGE_DIMENSIONS_TOO_SMALL"
    ) {
      return NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message:
            message === "IMAGE_DIMENSIONS_TOO_SMALL" || message === "IMAGE_TOO_SMALL"
              ? "ID card photos must be at least 900x560 pixels and 300 KB."
              : "Invalid Egyptian National ID number.",
        },
        { status: 400 }
      );
    }

    if (message === "FILE_TOO_LARGE") {
      return NextResponse.json(
        {
          success: false,
          error: "FILE_TOO_LARGE",
          message: "ID image exceeds the 8 MB limit.",
        },
        { status: 413 }
      );
    }

    if (message === "WALLET_EXISTS") {
      return NextResponse.json(
        {
          success: false,
          error: "WALLET_EXISTS",
          message: "You already have a Sufra Wallet.",
        },
        { status: 409 }
      );
    }

    if (message === "APPLICATION_PENDING") {
      return NextResponse.json(
        {
          success: false,
          error: "APPLICATION_PENDING",
          message: "You already have a wallet application under review.",
        },
        { status: 409 }
      );
    }

    console.error("[WalletApplication POST] Unexpected error:", error);
    return NextResponse.json(
      {
        success: false,
        error: "INTERNAL_ERROR",
        message: "Failed to submit wallet application.",
      },
      { status: 500 }
    );
  }
}
