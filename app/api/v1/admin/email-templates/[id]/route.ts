import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { validateEmailTemplateContent } from "@/lib/modules/notifications/emailRenderer";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const template = await prisma.emailTemplate.findUnique({ where: { id } });
    if (!template) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Template not found." },
        { status: 404 }
      );
    }
    return NextResponse.json({ success: true, data: template });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch template.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

const UpdateTemplateSchema = z.object({
  name: z.string().min(2).optional(),
  subject: z.string().optional(),
  subjectEn: z.string().optional(),
  subjectAr: z.string().nullable().optional(),
  htmlBody: z.string().optional(),
  bodyEn: z.string().optional(),
  bodyAr: z.string().nullable().optional(),
  placeholders: z.array(z.string()).optional(),
  isMarketing: z.boolean().optional(),
  archived: z.boolean().optional(),
});

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const adminUser = await requireAdminAccess(req, "marketing.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { id } = await params;
    const body = await req.json();
    const parsed = UpdateTemplateSchema.parse(body);

    const existing = await prisma.emailTemplate.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Template not found." },
        { status: 404 }
      );
    }

    if (parsed.archived !== undefined) {
      const updated = await prisma.emailTemplate.update({
        where: { id },
        data: {
          archivedAt: parsed.archived ? new Date() : null,
          updatedById: adminUser.userId,
        },
      });
      await logAdminAudit({
        adminUserId: adminUser.userId,
        adminName: adminUser.fullName,
        action: parsed.archived ? "EMAIL_TEMPLATE_ARCHIVE" : "EMAIL_TEMPLATE_RESTORE",
        entityType: "EMAIL_TEMPLATE",
        entityId: id,
        req,
      });
      return NextResponse.json({ success: true, data: updated });
    }

    const nextSubjectEn = (
      parsed.subjectEn ??
      parsed.subject ??
      existing.subjectEn ??
      existing.subject
    ).trim();
    const nextSubjectAr =
      parsed.subjectAr !== undefined ? parsed.subjectAr : existing.subjectAr;
    const nextBodyEn =
      parsed.bodyEn ?? parsed.htmlBody ?? existing.bodyEn ?? existing.htmlBody;
    const nextBodyAr = parsed.bodyAr !== undefined ? parsed.bodyAr : existing.bodyAr;
    const nextIsMarketing =
      parsed.isMarketing !== undefined ? parsed.isMarketing : existing.isMarketing;
    const nextDeclared =
      parsed.placeholders !== undefined ? parsed.placeholders : existing.placeholders;

    const validation = validateEmailTemplateContent({
      subjectEn: nextSubjectEn,
      subjectAr: nextSubjectAr,
      bodyEn: nextBodyEn,
      bodyAr: nextBodyAr,
      isMarketing: !existing.isSystem && nextIsMarketing,
      declaredPlaceholders: nextDeclared,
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

    const updated = await prisma.emailTemplate.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined ? { name: parsed.name.trim() } : {}),
        subject: nextSubjectEn,
        subjectEn: nextSubjectEn,
        subjectAr: nextSubjectAr,
        htmlBody: nextBodyEn,
        bodyEn: nextBodyEn,
        bodyAr: nextBodyAr,
        placeholders:
          nextDeclared.length > 0 ? nextDeclared : validation.detectedPlaceholders,
        isMarketing: !existing.isSystem && nextIsMarketing,
        updatedById: adminUser.userId,
      },
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "EMAIL_TEMPLATE_UPDATE",
      entityType: "EMAIL_TEMPLATE",
      entityId: id,
      beforeJson: {
        name: existing.name,
        subjectEn: existing.subjectEn || existing.subject,
        subjectAr: existing.subjectAr,
      },
      afterJson: {
        name: updated.name,
        subjectEn: updated.subjectEn,
        subjectAr: updated.subjectAr,
      },
      req,
    });

    return NextResponse.json({ success: true, data: updated });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to update template.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
