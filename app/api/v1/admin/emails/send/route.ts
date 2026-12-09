import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { dispatchQueuedEmailCampaign } from "@/lib/modules/notifications/emailService";
import { buildUsersWhereClause, type AdminUsersFilter } from "@/lib/modules/admin/usersService";
import { logAdminAudit } from "@/lib/modules/admin/auditService";
import { buildUnsubscribeUrl, renderEmailPreview } from "@/lib/modules/notifications/emailRenderer";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const CampaignSendSchema = z.object({
  templateId: z.string().min(1),
  dryRun: z.boolean().default(false),
  audience: z.object({
    type: z.enum([
      "ALL_ACTIVE_USERS",
      "NEWSLETTER_SUBSCRIBERS",
      "CUSTOMERS_WITH_ORDERS",
      "SPECIFIC_USERS",
      "USERS_FILTER",
      "MANUAL_PASTE",
    ]),
    userIds: z.array(z.string()).optional(),
    manualEmails: z.string().optional(),
    filters: z
      .object({
        search: z.string().optional(),
        hasOrders: z.enum(["all", "yes", "no"]).optional(),
        consent: z.enum(["all", "yes", "no"]).optional(),
        from: z.string().optional(),
        to: z.string().optional(),
      })
      .optional(),
  }),
});

interface ResolvedRecipient {
  email: string;
  userId?: string;
  fullName: string;
  locale: "ar" | "en";
}

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "marketing.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const parsed = CampaignSendSchema.parse(body);

    const template = await prisma.emailTemplate.findUnique({
      where: { id: parsed.templateId },
    });
    if (!template) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Email template not found." },
        { status: 404 }
      );
    }
    if (template.isSystem) {
      return NextResponse.json(
        {
          success: false,
          error: "SYSTEM_TEMPLATE_NOT_ALLOWED",
          message: "System transactional templates cannot be blasted to marketing audiences.",
        },
        { status: 400 }
      );
    }

    const recipientsMap = new Map<string, ResolvedRecipient>();
    const { type, userIds, manualEmails, filters } = parsed.audience;

    if (type === "SPECIFIC_USERS" && userIds && userIds.length > 0) {
      const users = await prisma.user.findMany({
        where: {
          id: { in: userIds },
          isActive: true,
          deletedAt: null,
          OR: [{ marketingConsent: true }, { isSubscribedToNewsletter: true }],
        },
        select: { id: true, email: true, fullName: true, locale: true },
      });
      for (const u of users) {
        recipientsMap.set(u.email.toLowerCase(), {
          email: u.email,
          userId: u.id,
          fullName: u.fullName,
          locale: u.locale === "en" ? "en" : "ar",
        });
      }
    } else if (type === "USERS_FILTER") {
      const where = buildUsersWhereClause({
        search: filters?.search,
        hasOrders: filters?.hasOrders || "all",
        consent: filters?.consent || "yes",
        from: filters?.from,
        to: filters?.to,
      } as AdminUsersFilter);
      const users = await prisma.user.findMany({
        where,
        select: { id: true, email: true, fullName: true, locale: true },
      });
      for (const u of users) {
        recipientsMap.set(u.email.toLowerCase(), {
          email: u.email,
          userId: u.id,
          fullName: u.fullName,
          locale: u.locale === "en" ? "en" : "ar",
        });
      }
    } else if (type === "MANUAL_PASTE" && manualEmails) {
      const rawList = manualEmails
        .split(/[\n,;]+/)
        .map((s) => s.trim().toLowerCase())
        .filter((s) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s));
      for (const em of rawList) {
        recipientsMap.set(em, { email: em, fullName: "Valued Customer", locale: "ar" });
      }
    } else if (type === "NEWSLETTER_SUBSCRIBERS") {
      const users = await prisma.user.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          OR: [{ marketingConsent: true }, { isSubscribedToNewsletter: true }],
        },
        select: { id: true, email: true, fullName: true, locale: true },
      });
      for (const u of users) {
        recipientsMap.set(u.email.toLowerCase(), {
          email: u.email,
          userId: u.id,
          fullName: u.fullName,
          locale: u.locale === "en" ? "en" : "ar",
        });
      }
      const subs = await prisma.newsletterSubscriber.findMany({ where: { isActive: true } });
      for (const s of subs) {
        const lower = s.email.toLowerCase();
        if (!recipientsMap.has(lower)) {
          recipientsMap.set(lower, { email: s.email, fullName: "Valued Customer", locale: "ar" });
        }
      }
    } else if (type === "CUSTOMERS_WITH_ORDERS") {
      const users = await prisma.user.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          orders: { some: {} },
          OR: [{ marketingConsent: true }, { isSubscribedToNewsletter: true }],
        },
        select: { id: true, email: true, fullName: true, locale: true },
      });
      for (const u of users) {
        recipientsMap.set(u.email.toLowerCase(), {
          email: u.email,
          userId: u.id,
          fullName: u.fullName,
          locale: u.locale === "en" ? "en" : "ar",
        });
      }
    } else {
      const users = await prisma.user.findMany({
        where: {
          isActive: true,
          deletedAt: null,
          OR: [{ marketingConsent: true }, { isSubscribedToNewsletter: true }],
        },
        select: { id: true, email: true, fullName: true, locale: true },
      });
      for (const u of users) {
        recipientsMap.set(u.email.toLowerCase(), {
          email: u.email,
          userId: u.id,
          fullName: u.fullName,
          locale: u.locale === "en" ? "en" : "ar",
        });
      }
    }

    const recipients = Array.from(recipientsMap.values());

    if (parsed.dryRun) {
      const first = recipients[0] || {
        email: adminUser.email,
        fullName: adminUser.fullName,
        locale: "ar" as const,
      };
      const rawSubject =
        first.locale === "ar" && template.subjectAr
          ? template.subjectAr
          : template.subjectEn || template.subject;
      const rawBody =
        first.locale === "ar" && template.bodyAr
          ? template.bodyAr
          : template.bodyEn || template.htmlBody;

      const preview = renderEmailPreview({
        subject: rawSubject,
        htmlBody: rawBody,
        variables: {
          fullName: first.fullName,
          customerName: first.fullName,
          unsubscribeUrl: buildUnsubscribeUrl(first.email),
        },
        dir: first.locale === "ar" ? "rtl" : "ltr",
      });

      return NextResponse.json({
        success: true,
        data: {
          recipientCount: recipients.length,
          firstThreeRecipients: recipients.slice(0, 3).map((r) => ({
            fullName: r.fullName,
            email: r.email,
            locale: r.locale,
          })),
          previewSubject: preview.subject,
          previewHtml: preview.html,
        },
      });
    }

    if (recipients.length === 0) {
      return NextResponse.json(
        {
          success: false,
          error: "NO_RECIPIENTS",
          message: "No eligible consented recipients matched the selected audience.",
        },
        { status: 400 }
      );
    }

    const dispatchResult = await dispatchQueuedEmailCampaign({
      templateId: template.id,
      recipients,
      audienceSource: type,
      audienceFilter: filters,
      adminUserId: adminUser.userId,
    });

    await logAdminAudit({
      adminUserId: adminUser.userId,
      adminName: adminUser.fullName,
      action: "EMAIL_CAMPAIGN_SENT",
      entityType: "EMAIL_TEMPLATE",
      entityId: template.id,
      afterJson: {
        campaignId: dispatchResult.campaign.id,
        audienceSource: type,
        totalEligible: dispatchResult.totalEligible,
        sentCount: dispatchResult.sentCount,
        failedCount: dispatchResult.failedCount,
      },
      req,
    });

    return NextResponse.json({
      success: true,
      message: `Campaign processed: ${dispatchResult.sentCount} sent, ${dispatchResult.failedCount} failed.`,
      data: dispatchResult,
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to dispatch email campaign.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
