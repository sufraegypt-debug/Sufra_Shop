import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { invalidateProductsCache } from "@/lib/modules/products/productService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const ReorderSchema = z.object({
  orderedIds: z.array(z.string().min(1)),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id: productId } = await params;
    const body = await req.json();
    const { orderedIds } = ReorderSchema.parse(body);

    await prisma.$transaction(
      orderedIds.map((piId, idx) =>
        prisma.productIngredient.updateMany({
          where: { id: piId, productId },
          data: { sortOrder: idx },
        })
      )
    );

    invalidateProductsCache();
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to reorder ingredients.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
