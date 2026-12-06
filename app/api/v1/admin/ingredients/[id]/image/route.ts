import { NextResponse } from "next/server";
import { requireAdminAccess, requireAdminReAuth } from "@/lib/middleware/authGuard";
import {
  uploadIngredientImageToCloudinary,
  deleteIngredientImageFromCloudinary,
} from "@/lib/modules/admin/adminService";

export const dynamic = "force-dynamic";

const ALLOWED_MIME_TYPES = ["image/jpeg", "image/jpg", "image/png", "image/webp"];
const MAX_FILE_SIZE = 5 * 1024 * 1024; // 5 MB

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: ingredientId } = await params;
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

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

    const updatedIngredient = await uploadIngredientImageToCloudinary(ingredientId, buffer);

    return NextResponse.json({
      success: true,
      data: updatedIngredient,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to upload ingredient image.";
    if (message === "INGREDIENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Ingredient not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const capCheck = await requireAdminAccess(req, "catalogue.write");
  if (capCheck instanceof NextResponse) return capCheck;

  const adminUser = await requireAdminReAuth(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: ingredientId } = await params;

    const updatedIngredient = await deleteIngredientImageFromCloudinary(ingredientId);

    return NextResponse.json({
      success: true,
      message: "Ingredient image removed successfully.",
      data: updatedIngredient,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to delete ingredient image.";
    if (message === "INGREDIENT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Ingredient not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
