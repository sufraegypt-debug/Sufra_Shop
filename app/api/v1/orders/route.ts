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
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch orders.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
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
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    const message = error instanceof Error ? error.message : "Failed to create order.";

    if (message === "ADDRESS_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Shipping address not found." },
        { status: 404 }
      );
    }

    if (message === "EMPTY_CART") {
      return NextResponse.json(
        { success: false, error: "EMPTY_CART", message: "Cannot place order with an empty cart." },
        { status: 400 }
      );
    }

    if (message === "INSUFFICIENT_WALLET_BALANCE") {
      return NextResponse.json(
        {
          success: false,
          error: "INSUFFICIENT_WALLET_BALANCE",
          message: "Your Sufra Wallet balance is insufficient for this order.",
        },
        { status: 409 }
      );
    }

    if (message === "WALLET_NOT_ACTIVE") {
      return NextResponse.json(
        {
          success: false,
          error: "WALLET_NOT_ACTIVE",
          message: "Your Sufra Wallet is not active.",
        },
        { status: 409 }
      );
    }

    if (message.startsWith("OUT_OF_STOCK:")) {
      const ingredientName = message.split(":")[1];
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
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
