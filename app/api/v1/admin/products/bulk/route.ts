import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { bulkProductAction } from "@/lib/modules/admin/catalogueService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const BulkSchema = z.object({
  productIds: z.array(z.string().min(1)).min(1),
  action: z.enum(["ACTIVATE", "DEACTIVATE", "ARCHIVE", "RESTORE", "HARD_DELETE"]),
  typedConfirmation: z.string().optional(),
});

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const parsed = BulkSchema.parse(body);

    const result = await bulkProductAction(
      parsed.productIds,
      parsed.action,
      parsed.typedConfirmation,
      { ...adminUser, req }
    );

    return NextResponse.json({ success: true, data: result });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Bulk operation failed.";
    if (message.startsWith("TYPED_CONFIRMATION_MISMATCH")) {
      return NextResponse.json(
        { success: false, error: "TYPED_CONFIRMATION_MISMATCH", message },
        { status: 400 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
