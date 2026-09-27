import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { addProductImageToCloudinary } from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId } = await params;
    const formData = await req.formData();
    const file = formData.get("file") as File | null;
    const isPrimary = formData.get("isPrimary") === "true";
    const displayOrderStr = formData.get("displayOrder") as string | null;
    const displayOrder = displayOrderStr ? parseInt(displayOrderStr, 10) : undefined;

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
        { success: false, error: "FILE_TOO_LARGE", message: "Image file size must not exceed 5MB." },
        { status: 400 }
      );
    }

    const bytes = await file.arrayBuffer();
    const buffer = Buffer.from(bytes);

    const createdImage = await addProductImageToCloudinary(
      productId,
      buffer,
      isPrimary,
      displayOrder
    );

    return NextResponse.json(
      {
        success: true,
        data: createdImage,
      },
      { status: 201 }
    );
  } catch (error: any) {
    if (error.message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to upload image." },
      { status: 500 }
    );
  }
}
