import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { seedSystemTemplates } from "@/lib/modules/notifications/emailService";
import { validateEmailTemplateContent } from "@/lib/modules/notifications/emailRenderer";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const CreateTemplateSchema = z.object({
  key: z.string().min(2),
  name: z.string().min(2),
  subject: z.string().min(1).optional(),
  subjectEn: z.string().min(1).optional(),
  subjectAr: z.string().nullable().optional(),
  htmlBody: z.string().min(1).optional(),
  bodyEn: z.string().min(1).optional(),
  bodyAr: z.string().nullable().optional(),
  placeholders: z.array(z.string()).optional(),
  isMarketing: z.boolean().default(true),
});

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    await seedSystemTemplates();
    const { searchParams } = new URL(req.url);
    const includeArchived = searchParams.get("includeArchived") === "true";

    const templates = await prisma.emailTemplate.findMany({
      where: includeArchived ? {} : { archivedAt: null },
      orderBy: [{ isSystem: "desc" }, { updatedAt: "desc" }],
      include: {
        updatedBy: { select: { id: true, fullName: true } },
        _count: { select: { sentEmails: true } },
        sentEmails: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { sentAt: true, createdAt: true },
        },
      },
    });

    return NextResponse.json({
      success: true,
      data: templates.map((t) => ({
        id: t.id,
        key: t.key,
        name: t.name,
        subject: t.subject,
        subjectEn: t.subjectEn || t.subject,
        subjectAr: t.subjectAr,
        htmlBody: t.htmlBody,
        bodyEn: t.bodyEn || t.htmlBody,
        bodyAr: t.bodyAr,
        placeholders: t.placeholders,
        isSystem: t.isSystem,
        isMarketing: t.isMarketing,
        archivedAt: t.archivedAt,
        updatedAt: t.updatedAt,
        updatedBy: t.updatedBy,
        sentCount: t._count.sentEmails,
        lastSentAt: t.sentEmails[0]?.sentAt || t.sentEmails[0]?.createdAt || null,
      })),
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch templates.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "marketing.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const parsed = CreateTemplateSchema.parse(body);

    const subjectEn = (parsed.subjectEn || parsed.subject || "").trim();
    const bodyEn = parsed.bodyEn || parsed.htmlBody || "";
    if (!subjectEn || !bodyEn) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "Subject and HTML body are required." },
        { status: 400 }
      );
    }

    const validation = validateEmailTemplateContent({
      subjectEn,
      subjectAr: parsed.subjectAr,
      bodyEn,
      bodyAr: parsed.bodyAr,
      isMarketing: parsed.isMarketing,
      declaredPlaceholders: parsed.placeholders,
    });

    if (!validation.valid) {
      return NextResponse.json(
        {
          success: false,
          error: "TEMPLATE_VALIDATION_FAILED",
          message: validation.errors.join(" "),
          details: validation.errors,
        },
        { status: 400 }
      );
    }

    const formattedKey = parsed.key
      .toUpperCase()
      .trim()
      .replace(/[^A-Z0-9_]/g, "_");

    const existing = await prisma.emailTemplate.findUnique({ where: { key: formattedKey } });
    if (existing) {
      return NextResponse.json(
        {
          success: false,
          error: "TEMPLATE_EXISTS",
          message: `Template with key '${formattedKey}' already exists.`,
        },
        { status: 400 }
      );
    }

    const created = await prisma.emailTemplate.create({
      data: {
        key: formattedKey,
        name: parsed.name.trim(),
        subject: subjectEn,
        subjectEn,
        subjectAr: parsed.subjectAr || null,
        htmlBody: bodyEn,
        bodyEn,
        bodyAr: parsed.bodyAr || null,
        placeholders:
          parsed.placeholders && parsed.placeholders.length > 0
            ? parsed.placeholders
            : validation.detectedPlaceholders,
        isSystem: false,
        isMarketing: parsed.isMarketing,
        updatedById: adminUser.userId,
      },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "EMAIL_TEMPLATE_CREATE",
      entityType: "EMAIL_TEMPLATE",
      entityId: created.id,
      afterJson: { key: created.key, name: created.name, subjectEn },
      req,
    });

    return NextResponse.json({ success: true, data: created }, { status: 201 });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to create template.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
