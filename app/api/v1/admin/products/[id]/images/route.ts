import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { uploadProductImageValidated } from "@/lib/modules/admin/catalogueService";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 10 * 1024 * 1024; // Accept up to 10MB upload, enforce 5MB after Cloudinary optimisation

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId } = await params;
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const isPrimary = formData.get("isPrimary") === "true";
    const displayOrderStr = formData.get("displayOrder") as string | null;
    const displayOrder = displayOrderStr ? parseInt(displayOrderStr, 10) : undefined;
    const altEn = (formData.get("altEn") as string | null) || undefined;
    const altAr = (formData.get("altAr") as string | null) || undefined;

    if (!file) {
      return NextResponse.json(
        { success: false, error: "MISSING_FILE", message: "Image file is required." },
        { status: 400 }
      );
    }

    if (!ALLOWED_MIME_TYPES.includes(file.type)) {
      return NextResponse.json(
        {
          success: false,
          error: "INVALID_FILE_TYPE",
          message: "Only JPEG, PNG, and WebP image formats are allowed.",
        },
        { status: 400 }
      );
    }

    if (file.size > MAX_FILE_SIZE) {
      return NextResponse.json(
        { success: false, error: "FILE_TOO_LARGE", message: "Source file size is too large." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const { image, belowRecommended } = await uploadProductImageValidated({
      productId,
      buffer,
      isPrimary,
      displayOrder,
      altEn,
      altAr,
      actor: { ...adminUser, req },
    });

    return NextResponse.json(
      {
        success: true,
        data: image,
        warning: belowRecommended ? "BELOW_RECOMMENDED_1200X900" : null,
      },
      { status: 201 }
    );
  } catch (error: unknown) {
    const err = error as Error & { code?: string };
    if (err.code === "IMAGE_DIMENSIONS_TOO_SMALL") {
      return NextResponse.json(
        { success: false, error: "IMAGE_DIMENSIONS_TOO_SMALL", message: err.message },
        { status: 400 }
      );
    }
    if (err.message === "IMAGE_TOO_LARGE_AFTER_OPT") {
      return NextResponse.json(
        {
          success: false,
          error: "IMAGE_TOO_LARGE",
          message: "Optimised image exceeds the 5MB maximum.",
        },
        { status: 400 }
      );
    }
    if (err.message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: err.message || "Failed to upload image." },
      { status: 500 }
    );
  }
}
