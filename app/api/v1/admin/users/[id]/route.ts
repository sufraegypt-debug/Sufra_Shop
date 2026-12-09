import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import {
  getAdminUserDetail,
  updateUserConsentAdmin,
  updateUserRoleAdmin,
} from "@/lib/modules/admin/usersService";
import { Role } from "@prisma/client";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const PatchUserSchema = z.object({
  marketingConsent: z.boolean().optional(),
  role: z.enum(["CUSTOMER", "ADMIN", "OWNER", "MANAGER", "SUPPORT", "ANALYST"]).optional(),
});

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const detail = await getAdminUserDetail(id);
    if (!detail) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "User not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: detail });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to load user.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = PatchUserSchema.parse(body);

    if (parsed.role !== undefined) {
      // Strictly Owner / Admin only
      const roleCheck = await requireAdminAccess(req, "roles.write");
      if (roleCheck instanceof NextResponse) return roleCheck;

      const updated = await updateUserRoleAdmin({
        userId: id,
        role: parsed.role as Role,
        actor: { userId: roleCheck.userId, fullName: roleCheck.fullName, req },
      });
      return NextResponse.json({ success: true, data: updated });
    }

    if (parsed.marketingConsent !== undefined) {
      const userCheck = await requireAdminAccess(req, "users.write");
      if (userCheck instanceof NextResponse) return userCheck;

      const updated = await updateUserConsentAdmin({
        userId: id,
        marketingConsent: parsed.marketingConsent,
        actor: { userId: userCheck.userId, fullName: userCheck.fullName, req },
      });
      return NextResponse.json({ success: true, data: updated });
    }

    return NextResponse.json(
      { success: false, error: "VALIDATION_ERROR", message: "No updatable field supplied." },
      { status: 400 }
    );
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to update user.";
    if (message === "USER_NOT_FOUND") {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "User not found." },
        { status: 404 }
      );
    }
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
