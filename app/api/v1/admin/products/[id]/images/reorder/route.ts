import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { reorderProductImages } from "@/lib/modules/admin/catalogueService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const ReorderSchema = z.object({
  orderedImageIds: z.array(z.string().min(1)),
});

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();
    const { orderedImageIds } = ReorderSchema.parse(body);

    await reorderProductImages(id, orderedImageIds, { ...adminUser, req });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to reorder images.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
