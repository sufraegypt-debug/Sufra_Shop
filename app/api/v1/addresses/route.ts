import { NextResponse } from "next/server";
import { requireAuth } from "@/lib/middleware/authGuard";
import { getUserAddresses, createAddress } from "@/lib/modules/addresses/addressService";
import { ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const addresses = await getUserAddresses(authUser.userId);
    return NextResponse.json({
      success: true,
      data: addresses,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch addresses." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const authUser = requireAuth(req);
  if (authUser instanceof NextResponse) return authUser;

  try {
    const body = await req.json();
    const address = await createAddress(authUser.userId, body);

    return NextResponse.json({
      success: true,
      data: address,
    });
  } catch (error: any) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }

    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to create address." },
      { status: 500 }
    );
  }
}
