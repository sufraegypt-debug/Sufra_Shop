import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { seedSystemTemplates } from "@/lib/modules/notifications/emailService";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    // Ensure system templates exist
    await seedSystemTemplates();

    const templates = await prisma.emailTemplate.findMany({
      orderBy: [{ isSystem: "desc" }, { createdAt: "desc" }],
      include: {
        _count: {
          select: { sentEmails: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: templates.map((t) => ({
        ...t,
        sentCount: t._count.sentEmails,
      })),
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to fetch email templates." },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const { key, name, subject, htmlBody } = body;

    if (!key || !name || !subject || !htmlBody) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "key, name, subject, and htmlBody are required." },
        { status: 400 }
      );
    }

    const formattedKey = String(key).toUpperCase().trim().replace(/[^A-Z0-9_]/g, "_");

    const existing = await prisma.emailTemplate.findUnique({
      where: { key: formattedKey },
    });

    if (existing) {
      return NextResponse.json(
        { success: false, error: "TEMPLATE_EXISTS", message: `Template with key '${formattedKey}' already exists.` },
        { status: 400 }
      );
    }

    const template = await prisma.emailTemplate.create({
      data: {
        key: formattedKey,
        name: String(name).trim(),
        subject: String(subject).trim(),
        htmlBody: String(htmlBody),
        isSystem: false,
      },
    });

    return NextResponse.json({
      success: true,
      data: template,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to create template." },
      { status: 500 }
    );
  }
}
