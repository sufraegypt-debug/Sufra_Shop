import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { adjustIngredientStock } from "@/lib/modules/admin/catalogueService";
import { prisma } from "@/lib/db/prisma";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const StockAdjustSchema = z.object({
  delta: z.number().refine((v) => v !== 0, "Delta cannot be zero"),
  reason: z.enum(["MANUAL_RECEIVE", "MANUAL_CORRECTION", "MANUAL_WASTE"]),
  note: z.string().min(2, "Audit reason note is required"),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const movements = await prisma.stockMovement.findMany({
      where: { ingredientId: id },
      take: 30,
      orderBy: { createdAt: "desc" },
      include: {
        adminUser: { select: { fullName: true, email: true } },
        order: { select: { orderNumber: true } },
      },
    });

    return NextResponse.json({
      success: true,
      data: movements.map((m) => ({
        id: m.id,
        delta: Number(m.delta),
        balanceAfter: Number(m.balanceAfter),
        reason: m.reason,
        note: m.note,
        adminName: m.adminUser?.fullName || "System",
        orderNumber: m.order?.orderNumber || null,
        createdAt: m.createdAt,
      })),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load stock movements.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "catalogue.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = StockAdjustSchema.parse(body);

    const updated = await adjustIngredientStock({
      ingredientId: id,
      delta: parsed.delta,
      reason: parsed.reason,
      note: parsed.note,
      actor: { ...adminUser, req },
    });

    return NextResponse.json({
      success: true,
      data: {
        ...updated,
        stockQuantity: Number(updated.stockQuantity),
      },
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to adjust stock.";
    if (message === "NEGATIVE_STOCK_NOT_ALLOWED") {
      return NextResponse.json(
        { success: false, error: "NEGATIVE_STOCK", message: "Stock quantity cannot become negative." },
        { status: 400 }
      );
    }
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
