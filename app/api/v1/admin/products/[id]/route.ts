import { NextResponse } from "next/server";
import { requireAdminAccess, requireAdminReAuth } from "@/lib/middleware/authGuard";
import {
  getExtendedAdminProductById,
  updateExtendedProduct,
  hardDeleteProductWithGuard,
} from "@/lib/modules/admin/catalogueService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const UpdateProductSchema = z.object({
  categoryId: z.string().min(1).optional(),
  sku: z.string().nullable().optional(),
  nameEn: z.string().min(1).optional(),
  nameAr: z.string().nullable().optional(),
  slugEn: z.string().min(1).optional(),
  slugAr: z.string().nullable().optional(),
  shortDescEn: z.string().nullable().optional(),
  shortDescAr: z.string().nullable().optional(),
  longDescEn: z.string().nullable().optional(),
  longDescAr: z.string().nullable().optional(),
  prepNoteEn: z.string().nullable().optional(),
  prepNoteAr: z.string().nullable().optional(),
  cardBadgeEn: z.string().nullable().optional(),
  cardBadgeAr: z.string().nullable().optional(),
  basePrice: z.number().min(0).optional(),
  discountType: z.enum(["NONE", "PERCENTAGE", "FIXED"]).optional(),
  discountValue: z.number().min(0).optional(),
  costPerUnitEgp: z.number().min(0).optional(),
  packagingCostEgp: z.number().min(0).optional(),
  calories: z.number().int().min(0).nullable().optional(),
  allergens: z.array(z.string()).optional(),
  tags: z.array(z.string()).optional(),
  prepTime: z.number().int().min(1).optional(),
  servingsDefault: z.number().int().min(1).optional(),
  isFeatured: z.boolean().optional(),
  visibility: z.enum(["VISIBLE", "HIDDEN"]).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "ARCHIVED", "DELETED"]).optional(),
  recipeVideoUrl: z.string().nullable().optional(),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const product = await getExtendedAdminProductById(id);

    if (!product) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({ success: true, data: product });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load product.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();

    // Support legacy fields gracefully (name -> nameEn, description -> longDescEn, isActive -> status)
    const normalizedBody = {
      ...body,
      ...(body.name !== undefined && body.nameEn === undefined ? { nameEn: body.name } : {}),
      ...(body.description !== undefined && body.longDescEn === undefined
        ? { longDescEn: body.description }
        : {}),
      ...(body.shortDescription !== undefined && body.shortDescEn === undefined
        ? { shortDescEn: body.shortDescription }
        : {}),
      ...(body.isActive !== undefined && body.status === undefined
        ? { status: body.isActive ? "ACTIVE" : "INACTIVE" }
        : {}),
    };

    const validated = UpdateProductSchema.parse(normalizedBody);
    const updated = await updateExtendedProduct(id, validated, { ...adminUser, req });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        {
          success: false,
          error: "VALIDATION_ERROR",
          message: "Validation failed.",
          details: error.issues,
        },
        { status: 400 }
      );
    }

    const message = error instanceof Error ? error.message : "Failed to update product.";
    if (message === "PRODUCT_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Product not found." },
        { status: 404 }
      );
    }
    if (message.startsWith("BELOW_COST_FLOOR")) {
      return NextResponse.json(
        { success: false, error: "BELOW_COST_FLOOR", message },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  // Both catalogue.write capability AND password re-auth required for hard deletes
  const capCheck = await requireAdminAccess(req, "catalogue.write");
  if (capCheck instanceof NextResponse) return capCheck;

  const reAuth = await requireAdminReAuth(req);
  if (reAuth instanceof NextResponse) return reAuth;

  try {
    const { id } = await params;
    let body: { typedConfirmation?: string; mode?: "ARCHIVE" | "HARD_DELETE" } = {};
    try {
      body = await req.json();
    } catch {
      body = {};
    }

    if (body.mode === "ARCHIVE") {
      const archived = await updateExtendedProduct(
        id,
        { status: "ARCHIVED" },
        { ...capCheck, req }
      );
      return NextResponse.json({ success: true, data: archived });
    }

    const confirmation =
      body.typedConfirmation || req.headers.get("x-confirm-delete") || "";
    const result = await hardDeleteProductWithGuard(id, confirmation, { ...capCheck, req });

    return NextResponse.json({ success: true, data: result });
  } catch (error: unknown) {
    const err = error as Error & { code?: string; meta?: unknown };
    if (err.code === "HARD_DELETE_BLOCKED") {
      return NextResponse.json(
        {
          success: false,
          error: "HARD_DELETE_BLOCKED",
          message: err.message,
          meta: err.meta,
        },
        { status: 409 }
      );
    }
    if (err.message === "TYPED_CONFIRMATION_MISMATCH") {
      return NextResponse.json(
        {
          success: false,
          error: "TYPED_CONFIRMATION_MISMATCH",
          message: "Please type the product name or DELETE to confirm permanent removal.",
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
      { success: false, error: "INTERNAL_ERROR", message: err.message },
      { status: 500 }
    );
  }
}
