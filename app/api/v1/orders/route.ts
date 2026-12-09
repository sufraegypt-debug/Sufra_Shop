import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { createOrder, getUserOrders } from "@/lib/modules/orders/orderService";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const orders = await getUserOrders(authUser.userId);
    return NextResponse.json({
      success: true,
      data: orders,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch orders." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const body = await req.json();
    const order = await createOrder(authUser.userId, body);

    return NextResponse.json({
      success: true,
      data: order,
    });
  } catch (error: any) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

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
          message: `Ingredient '${ingredientName}' is out of stock for one or more items in your cart.`,
        },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to create order." },
      { status: 500 }
    );
  }
}
