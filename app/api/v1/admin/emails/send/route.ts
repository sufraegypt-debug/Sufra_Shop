import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import { sendEmail } from "@/lib/modules/notifications/emailService";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const adminUser = requireAdmin(req);
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const { templateId, audience } = body;

    if (!templateId || !audience || !audience.type) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", message: "templateId and audience configuration are required." },
        { status: 400 }
      );
    }

    const template = await prisma.emailTemplate.findUnique({
      where: { id: templateId },
    });

    if (!template) {
      return NextResponse.json(
        { success: false, error: "NOT_FOUND", message: "Email template not found." },
        { status: 404 }
      );
    }

    // SERVER-SIDE SECURITY ENFORCEMENT: System templates cannot be blasted manually
    if (template.isSystem) {
      return NextResponse.json(
        {
          success: false,
          error: "SYSTEM_TEMPLATE_NOT_ALLOWED",
          message: "System transactional templates (e.g., verification, password reset) cannot be manually dispatched to campaign audiences.",
        },
        { status: 400 }
      );
    }

    // Resolve target recipients (email & optional userId)
    const recipientsMap = new Map<string, { email: string; userId?: string; fullName: string }>();

    if (audience.type === "SPECIFIC_USERS") {
      const userIds: string[] = Array.isArray(audience.userIds) ? audience.userIds : [];
      if (userIds.length > 0) {
        const users = await prisma.user.findMany({
          where: { id: { in: userIds }, isActive: true },
          select: { id: true, email: true, fullName: true },
        });
        users.forEach((u) => {
          recipientsMap.set(u.email.toLowerCase(), { email: u.email, userId: u.id, fullName: u.fullName });
        });
      }
    } else if (audience.type === "SEGMENT") {
      const filters = audience.filters || {};
      const whereClause: any = { isActive: true };

      if (filters.isNewsletterSubscriber !== undefined) {
        whereClause.isSubscribedToNewsletter = filters.isNewsletterSubscriber;
      }

      if (filters.hasOrdered) {
        whereClause.orders = { some: {} };
      }

      if (filters.role) {
        whereClause.role = filters.role;
      }

      const users = await prisma.user.findMany({
        where: whereClause,
        select: { id: true, email: true, fullName: true },
      });

      users.forEach((u) => {
        recipientsMap.set(u.email.toLowerCase(), { email: u.email, userId: u.id, fullName: u.fullName });
      });

      // If segment targets newsletter subscribers, also include standalone NewsletterSubscribers who are not registered Users
      if (filters.isNewsletterSubscriber) {
        const newsletterOnly = await prisma.newsletterSubscriber.findMany({
          where: { isActive: true },
        });
        newsletterOnly.forEach((sub) => {
          const emailLower = sub.email.toLowerCase();
          if (!recipientsMap.has(emailLower)) {
            recipientsMap.set(emailLower, { email: sub.email, fullName: "Valued Customer" });
          }
        });
      }
    } else if (audience.type === "ALL_ACTIVE_USERS") {
      const users = await prisma.user.findMany({
        where: { isActive: true },
        select: { id: true, email: true, fullName: true },
      });
      users.forEach((u) => {
        recipientsMap.set(u.email.toLowerCase(), { email: u.email, userId: u.id, fullName: u.fullName });
      });
    } else {
      return NextResponse.json(
        { success: false, error: "INVALID_AUDIENCE_TYPE", message: `Unsupported audience type: ${audience.type}` },
        { status: 400 }
      );
    }

    const recipientsList = Array.from(recipientsMap.values());

    if (recipientsList.length === 0) {
      return NextResponse.json({
        success: true,
        message: "No active recipients matched the specified audience parameters.",
        totalRecipients: 0,
        sentCount: 0,
        failedCount: 0,
      });
    }

    // Process dispatches with batching to avoid flooding Resend API rate limits
    let sentCount = 0;
    let failedCount = 0;

    for (let i = 0; i < recipientsList.length; i++) {
      const rec = recipientsList[i];
      const res = await sendEmail({
        templateKey: template.key,
        recipientEmail: rec.email,
        recipientUserId: rec.userId,
        variables: {
          fullName: rec.fullName,
          customerName: rec.fullName,
        },
      });

      if (res.success) {
        sentCount++;
      } else {
        failedCount++;
      }

      // Small 100ms delay between sends to respect rate limits
      if (i < recipientsList.length - 1) {
        await new Promise((resolve) => setTimeout(resolve, 100));
      }
    }

    return NextResponse.json({
      success: true,
      message: `Campaign email dispatch completed for ${recipientsList.length} recipients.`,
      totalRecipients: recipientsList.length,
      sentCount,
      failedCount,
    });
  } catch (error: any) {
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message: error.message || "Failed to dispatch campaign emails." },
      { status: 500 }
    );
  }
}
