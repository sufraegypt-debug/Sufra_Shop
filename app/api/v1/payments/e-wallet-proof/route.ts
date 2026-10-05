import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { submitEWalletProof } from "@/lib/modules/payments/eWalletService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const formData = await req.formData();
    const screenshotFile = formData.get("screenshot") as File | null;
    const addressId = formData.get("addressId") as string | null;
    const orderId = formData.get("orderId") as string | null;

    if (!screenshotFile) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Screenshot image file is required." },
        { status: 400 }
      );
    }

    if (!orderId && !addressId) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Address ID or Order ID is required." },
        { status: 400 }
      );
    }

    const arrayBuffer = await screenshotFile.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const result = await submitEWalletProof({
      userId: authUser.userId,
      addressId: addressId || "",
      orderId: orderId || undefined,
      screenshotBuffer: buffer,
    });

    return NextResponse.json({
      success: true,
      message: "E-wallet transfer proof submitted successfully. Pending admin review.",
      data: result,
    });
  } catch (error: any) {
    if (error.message === "ADDRESS_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Shipping address not found." },
        { status: 404 }
      );
    }

    if (error.message === "EMPTY_CART") {
      return NextResponse.json(
        { success: false, error: "EMPTY_CART", message: "Cannot place order with an empty cart." },
        { status: 400 }
      );
    }

    if (error.message.startsWith("OUT_OF_STOCK:")) {
      const ingredientName = error.message.split(":")[1];
      return NextResponse.json(
        {
          success: false,
          error: "OUT_OF_STOCK",
          message: `Ingredient '${ingredientName}' is out of stock.`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to submit e-wallet proof." },
      { status: 500 }
    );
  }
}
