import { prisma } from "@/lib/db/prisma";
import { Resend } from "resend";
import {
  renderEmailPreview,
  buildUnsubscribeUrl,
  extractPlaceholderTokens,
} from "./emailRenderer";

export function getResendClient(): Resend {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }
  return new Resend(apiKey);
}

export function renderTemplate(htmlBody: string, variables: Record<string, string>): string {
  let rendered = htmlBody;
  for (const [key, val] of Object.entries(variables)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, "g");
    rendered = rendered.replace(regex, val ?? "");
  }
  return rendered;
}

export async function getEmailSenderSettings() {
  const settings = await prisma.appSettings.findUnique({ where: { id: "default" } });
  return {
    transactionalFromEmail:
      settings?.transactionalFromEmail ||
      process.env.RESEND_FROM_TRANSACTIONAL ||
      "support@sufra.site",
    transactionalFromName: settings?.transactionalFromName || "Sufra",
    transactionalReplyTo:
      settings?.transactionalReplyTo ||
      process.env.RESEND_REPLY_TO ||
      "support@sufra.site",
    marketingFromEmail:
      settings?.marketingFromEmail ||
      process.env.RESEND_FROM_MARKETING ||
      "hello@sufra.site",
    marketingFromName: settings?.marketingFromName || "Sufra",
    ceoEmail: settings?.ceoEmail || "ceo@sufra.site",
    supportDomainVerified: settings?.supportDomainVerified ?? false,
    helloDomainVerified: settings?.helloDomainVerified ?? false,
    dmarcPolicy:
      settings?.dmarcPolicy || "v=DMARC1; p=none; rua=mailto:support@sufra.site",
  };
}

export const SYSTEM_TEMPLATES = [
  {
    key: "SIGNUP_VERIFICATION",
    name: "Signup Email Verification",
    subject: "Verify your Sufra account email",
    subjectEn: "Verify your Sufra account email",
    subjectAr: "تأكيد بريدك الإلكتروني في سفرة",
    isSystem: true,
    isMarketing: false,
    placeholders: ["fullName", "code"],
    htmlBody: `<div style="font-family: Poppins, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E8E8E8; border-radius: 12px; background: #FFFFFF;">
  <h2 style="color: #ED1C24; margin-top: 0;">Welcome to Sufra</h2>
  <p>Hello <strong>{{fullName}}</strong>,</p>
  <p>Please use the following 6-digit verification code to confirm your email:</p>
  <div style="background-color: #FAFAFA; padding: 16px; text-align: center; border-radius: 10px; border: 1px solid #E8E8E8; margin: 20px 0;">
    <span style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #ED1C24;">{{code}}</span>
  </div>
  <p style="font-size: 13px; color: #6B6B6B;">This code expires in 10 minutes.</p>
  <hr style="border: none; border-top: 1px solid #E8E8E8; margin: 20px 0;" />
  <p style="font-size: 11px; color: #6B6B6B; text-align: center;">Sufra Meal Kits — Cairo, Egypt</p>
</div>`,
    bodyAr: `<div dir="rtl" style="font-family: Almarai, Tahoma, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E8E8E8; border-radius: 12px; background: #FFFFFF; text-align: right;">
  <h2 style="color: #ED1C24; margin-top: 0;">أهلاً بك في سفرة</h2>
  <p>مرحباً <strong>{{fullName}}</strong>،</p>
  <p>استخدم رمز التحقق التالي لتأكيد بريدك الإلكتروني:</p>
  <div style="background-color: #FAFAFA; padding: 16px; text-align: center; border-radius: 10px; border: 1px solid #E8E8E8; margin: 20px 0;">
    <span dir="ltr" style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #ED1C24;">{{code}}</span>
  </div>
  <p style="font-size: 13px; color: #6B6B6B;">الرمز صالح لمدة 10 دقائق.</p>
  <hr style="border: none; border-top: 1px solid #E8E8E8; margin: 20px 0;" />
  <p style="font-size: 11px; color: #6B6B6B; text-align: center;">سفرة للوجبات الطازجة — القاهرة، مصر</p>
</div>`,
  },
  {
    key: "PASSWORD_RESET",
    name: "Password Reset Request",
    subject: "Reset your Sufra account password",
    subjectEn: "Reset your Sufra account password",
    subjectAr: "إعادة تعيين كلمة مرور حساب سفرة",
    isSystem: true,
    isMarketing: false,
    placeholders: ["fullName", "code"],
    htmlBody: `<div style="font-family: Poppins, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E8E8E8; border-radius: 12px; background: #FFFFFF;">
  <h2 style="color: #ED1C24; margin-top: 0;">Password Reset Request</h2>
  <p>Hello <strong>{{fullName}}</strong>,</p>
  <p>Use the verification code below to reset your password:</p>
  <div style="background-color: #FAFAFA; padding: 16px; text-align: center; border-radius: 10px; border: 1px solid #E8E8E8; margin: 20px 0;">
    <span style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #ED1C24;">{{code}}</span>
  </div>
  <p style="font-size: 13px; color: #6B6B6B;">This code is valid for 10 minutes.</p>
</div>`,
    bodyAr: `<div dir="rtl" style="font-family: Almarai, Tahoma, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E8E8E8; border-radius: 12px; background: #FFFFFF; text-align: right;">
  <h2 style="color: #ED1C24; margin-top: 0;">طلب إعادة تعيين كلمة المرور</h2>
  <p>مرحباً <strong>{{fullName}}</strong>،</p>
  <p>استخدم رمز التحقق التالي لإعادة تعيين كلمة المرور:</p>
  <div style="background-color: #FAFAFA; padding: 16px; text-align: center; border-radius: 10px; border: 1px solid #E8E8E8; margin: 20px 0;">
    <span dir="ltr" style="font-size: 30px; font-weight: 800; letter-spacing: 6px; color: #ED1C24;">{{code}}</span>
  </div>
  <p style="font-size: 13px; color: #6B6B6B;">الرمز صالح لمدة 10 دقائق.</p>
</div>`,
  },
  {
    key: "ORDER_CONFIRMATION",
    name: "Order Confirmation",
    subject: "Your Sufra Order #{{orderNumber}} Confirmation",
    subjectEn: "Your Sufra Order #{{orderNumber}} Confirmation",
    subjectAr: "تأكيد طلبك رقم #{{orderNumber}} من سفرة",
    isSystem: true,
    isMarketing: false,
    placeholders: ["customerName", "orderNumber", "totalAmount", "paymentMethod"],
    htmlBody: `<div style="font-family: Poppins, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E8E8E8; border-radius: 12px; background: #FFFFFF;">
  <h2 style="color: #ED1C24; margin-top: 0;">Order Confirmed</h2>
  <p>Hello <strong>{{customerName}}</strong>,</p>
  <p>Your Sufra order <strong>#{{orderNumber}}</strong> has been received and is being prepared.</p>
  <div style="background-color: #FAFAFA; padding: 16px; border-radius: 10px; border: 1px solid #E8E8E8; margin: 20px 0;">
    <p style="margin: 5px 0;"><strong>Total Amount:</strong> {{totalAmount}} EGP</p>
    <p style="margin: 5px 0;"><strong>Payment Method:</strong> {{paymentMethod}}</p>
  </div>
  <p style="font-size: 12px; color: #6B6B6B;">Need help? Reply directly to support@sufra.site.</p>
</div>`,
    bodyAr: `<div dir="rtl" style="font-family: Almarai, Tahoma, Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 24px; border: 1px solid #E8E8E8; border-radius: 12px; background: #FFFFFF; text-align: right;">
  <h2 style="color: #ED1C24; margin-top: 0;">تم تأكيد طلبك</h2>
  <p>مرحباً <strong>{{customerName}}</strong>،</p>
  <p>استلمنا طلبك رقم <strong dir="ltr">#{{orderNumber}}</strong> وجاري تجهيزه في مطبخ سفرة.</p>
  <div style="background-color: #FAFAFA; padding: 16px; border-radius: 10px; border: 1px solid #E8E8E8; margin: 20px 0;">
    <p style="margin: 5px 0;"><strong>الإجمالي:</strong> <span dir="ltr">{{totalAmount}} EGP</span></p>
    <p style="margin: 5px 0;"><strong>طريقة الدفع:</strong> {{paymentMethod}}</p>
  </div>
  <p style="font-size: 12px; color: #6B6B6B;">للمساعدة يمكنك الرد على support@sufra.site.</p>
</div>`,
  },
];

export async function seedSystemTemplates() {
  for (const t of SYSTEM_TEMPLATES) {
    await prisma.emailTemplate.upsert({
      where: { key: t.key },
      update: {
        name: t.name,
        subject: t.subject,
        subjectEn: t.subjectEn,
        subjectAr: t.subjectAr,
        htmlBody: t.htmlBody,
        bodyEn: t.htmlBody,
        bodyAr: t.bodyAr,
        placeholders: t.placeholders,
        isSystem: true,
        isMarketing: false,
      },
      create: {
        key: t.key,
        name: t.name,
        subject: t.subject,
        subjectEn: t.subjectEn,
        subjectAr: t.subjectAr,
        htmlBody: t.htmlBody,
        bodyEn: t.htmlBody,
        bodyAr: t.bodyAr,
        placeholders: t.placeholders,
        isSystem: true,
        isMarketing: false,
      },
    });
  }
}

export interface SendEmailOptions {
  templateKey: string;
  recipientEmail: string;
  variables?: Record<string, string>;
  recipientUserId?: string;
  locale?: "ar" | "en";
  campaignId?: string;
  adminUserId?: string;
  audienceSource?: string;
  isTestBanner?: boolean;
}

export async function sendEmail({
  templateKey,
  recipientEmail,
  variables = {},
  recipientUserId,
  locale,
  campaignId,
  adminUserId,
  audienceSource,
  isTestBanner = false,
}: SendEmailOptions) {
  let template = await prisma.emailTemplate.findUnique({
    where: { key: templateKey },
  });

  if (!template) {
    await seedSystemTemplates();
    template = await prisma.emailTemplate.findUniqueOrThrow({
      where: { key: templateKey },
    });
  }

  let effectiveLocale: "ar" | "en" = locale || "ar";
  if (!locale && recipientUserId) {
    const u = await prisma.user.findUnique({
      where: { id: recipientUserId },
      select: { locale: true },
    });
    if (u?.locale === "en" || u?.locale === "ar") {
      effectiveLocale = u.locale;
    }
  }

  const rawSubject =
    effectiveLocale === "ar" && template.subjectAr
      ? template.subjectAr
      : template.subjectEn || template.subject;
  const rawBody =
    effectiveLocale === "ar" && template.bodyAr
      ? template.bodyAr
      : template.bodyEn || template.htmlBody;

  const unsubscribeUrl = buildUnsubscribeUrl(recipientEmail);
  const fullVars: Record<string, string> = {
    unsubscribeUrl,
    ...variables,
  };

  const rendered = renderEmailPreview({
    subject: rawSubject,
    htmlBody: rawBody,
    variables: fullVars,
    dir: effectiveLocale === "ar" ? "rtl" : "ltr",
    isTestBanner,
  });

  const senderCfg = await getEmailSenderSettings();
  const isTransactional = template.isSystem || !template.isMarketing;
  const fromHeader = isTransactional
    ? `${senderCfg.transactionalFromName} <${senderCfg.transactionalFromEmail}>`
    : `${senderCfg.marketingFromName} <${senderCfg.marketingFromEmail}>`;

  const sentEmailRecord = await prisma.sentEmail.create({
    data: {
      templateId: template.id,
      campaignId: campaignId || null,
      recipientUserId: recipientUserId || null,
      adminUserId: adminUserId || null,
      recipientEmail: recipientEmail.toLowerCase(),
      subject: rendered.subject,
      fromAddress: fromHeader,
      audienceSource: audienceSource || (isTransactional ? "TRANSACTIONAL" : "CAMPAIGN"),
      locale: effectiveLocale,
      status: "QUEUED",
    },
  });

  const attemptSend = async () => {
    const resendClient = getResendClient();
    const resendResult = await resendClient.emails.send({
      from: fromHeader,
      replyTo: isTransactional ? senderCfg.transactionalReplyTo : undefined,
      to: recipientEmail,
      subject: rendered.subject,
      html: rendered.html,
      headers: !isTransactional
        ? {
          "List-Unsubscribe": `<${unsubscribeUrl}>`,
          "List-Unsubscribe-Post": "List-Unsubscribe=One-Click",
        }
        : undefined,
    });

    if (resendResult.error) {
      throw new Error(resendResult.error.message || "Resend API error");
    }
    return resendResult.data?.id || null;
  };

  let lastError = "";
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const providerMessageId = await attemptSend();
      await prisma.sentEmail.update({
        where: { id: sentEmailRecord.id },
        data: {
          status: "SENT",
          providerMessageId,
          retryCount: attempt,
          sentAt: new Date(),
        },
      });
      return { success: true, sentEmailId: sentEmailRecord.id, providerMessageId };
    } catch (err: unknown) {
      lastError = err instanceof Error ? err.message : String(err);
      if (attempt === 0) {
        await new Promise((r) => setTimeout(r, 150));
      }
    }
  }

  await prisma.sentEmail.update({
    where: { id: sentEmailRecord.id },
    data: {
      status: "FAILED",
      retryCount: 1,
      error: lastError,
    },
  });

  console.error(`[EmailService] Failed after retry (${recipientEmail}):`, lastError);
  return { success: false, sentEmailId: sentEmailRecord.id, error: lastError };
}

export async function dispatchQueuedEmailCampaign(params: {
  templateId: string;
  recipients: Array<{ email: string; userId?: string; fullName: string; locale?: "ar" | "en" }>;
  audienceSource: string;
  audienceFilter?: unknown;
  adminUserId: string;
}) {
  const template = await prisma.emailTemplate.findUnique({
    where: { id: params.templateId },
  });
  if (!template) throw new Error("TEMPLATE_NOT_FOUND");
  if (template.isSystem) throw new Error("SYSTEM_TEMPLATE_NOT_ALLOWED");

  // Enforce marketing consent strictly across registered users & newsletter unsubscribes
  const emailsLower = params.recipients.map((r) => r.email.toLowerCase());
  const unsubscribedUsers = await prisma.user.findMany({
    where: {
      email: { in: emailsLower },
      marketingConsent: false,
      isSubscribedToNewsletter: false,
    },
    select: { email: true },
  });
  const blockedEmails = new Set(unsubscribedUsers.map((u) => u.email.toLowerCase()));

  const eligible = params.recipients.filter(
    (r) => !blockedEmails.has(r.email.toLowerCase())
  );

  const campaign = await prisma.emailCampaign.create({
    data: {
      templateId: template.id,
      adminUserId: params.adminUserId,
      audienceSource: params.audienceSource,
      audienceFilter: params.audienceFilter ? (params.audienceFilter as object) : undefined,
      totalRecipients: eligible.length,
      status: "PROCESSING",
    },
  });

  let sentCount = 0;
  let failedCount = 0;

  for (let i = 0; i < eligible.length; i++) {
    const rec = eligible[i];
    const result = await sendEmail({
      templateKey: template.key,
      recipientEmail: rec.email,
      recipientUserId: rec.userId,
      locale: rec.locale || "ar",
      campaignId: campaign.id,
      adminUserId: params.adminUserId,
      audienceSource: params.audienceSource,
      variables: {
        fullName: rec.fullName,
        customerName: rec.fullName,
      },
    });

    if (result.success) sentCount++;
    else failedCount++;

    // Rate limit protection between sends
    if (i < eligible.length - 1) {
      await new Promise((r) => setTimeout(r, 80));
    }
  }

  const finalStatus =
    failedCount > 0 && sentCount === 0 ? "FAILED" : "COMPLETED";

  const updatedCampaign = await prisma.emailCampaign.update({
    where: { id: campaign.id },
    data: {
      sentCount,
      failedCount,
      status: finalStatus,
    },
  });

  return {
    campaign: updatedCampaign,
    totalEligible: eligible.length,
    skippedUnsubscribed: params.recipients.length - eligible.length,
    sentCount,
    failedCount,
  };
}

export { extractPlaceholderTokens };
