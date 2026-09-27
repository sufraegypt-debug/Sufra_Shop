import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const template = await prisma.emailTemplate.findUnique({
      where: { id },
      include: {
        _count: { select: { sentEmails: true } },
      },
    });

    if (!template) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Email template not found." },
        { status: 404 }
      );
    }

    return NextResponse.json({
      success: true,
      data: template,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch template." },
      { status: 500 }
    );
  }
}

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();
    const { name, subject, htmlBody } = body;

    const existing = await prisma.emailTemplate.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Template not found." },
        { status: 404 }
      );
    }

    const updated = await prisma.emailTemplate.update({
      where: { id },
      data: {
        ...(name ? { name: String(name).trim() } : {}),
        ...(subject ? { subject: String(subject).trim() } : {}),
        ...(htmlBody !== undefined ? { htmlBody: String(htmlBody) } : {}),
      },
    });

    return NextResponse.json({
      success: true,
      data: updated,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to update template." },
      { status: 500 }
    );
  }
}
