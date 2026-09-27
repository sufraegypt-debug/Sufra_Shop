import { prisma } from "@/lib/db/prisma";
import { Resend } from "resend";

const resendApiKey = process.env.RESEND_API_KEY || "re_ALiWak75_eCEGHdEqyGfRD1brWfPGxyRE";
const resend = new Resend(resendApiKey);

const DEFAULT_FROM = process.env.RESEND_FROM_EMAIL || "Sufra <no-reply@sufra.site>";

export function renderTemplate(htmlBody: string, variables: Record<string, string>): string {
  let rendered = htmlBody;
  for (const [key, val] of Object.entries(variables)) {
    const regex = new RegExp(`{{\\s*${key}\\s*}}`, "g");
    rendered = rendered.replace(regex, val ?? "");
  }
  return rendered;
}

export const SYSTEM_TEMPLATES = [
  {
    key: "SIGNUP_VERIFICATION",
    name: "Signup Email Verification",
    subject: "Verify your Sufra account email",
    isSystem: true,
    htmlBody: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; rounded: 12px;">
        <h2 style="color: #ED1C24;">Welcome to Sufra!</h2>
        <p>Hello <strong>{{fullName}}</strong>,</p>
        <p>Thank you for registering with Sufra. Please use the following 6-digit verification code to complete your email verification:</p>
        <div style="background-color: #f7f7f7; padding: 15px; text-align: center; border-radius: 8px; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #ED1C24;">{{code}}</span>
        </div>
        <p style="font-size: 13px; color: #666;">This code is valid for <strong>10 minutes</strong>. If you did not sign up for a Sufra account, please ignore this email.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 11px; color: #999; text-align: center;">Sufra Meal Kits — Fresh Authentic Egyptian Cooking</p>
      </div>
    `,
  },
  {
    key: "PASSWORD_RESET",
    name: "Password Reset Request",
    subject: "Reset your Sufra account password",
    isSystem: true,
    htmlBody: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; rounded: 12px;">
        <h2 style="color: #ED1C24;">Password Reset Request</h2>
        <p>Hello <strong>{{fullName}}</strong>,</p>
        <p>We received a request to reset your Sufra account password. Use the verification code below to reset your password:</p>
        <div style="background-color: #f7f7f7; padding: 15px; text-align: center; border-radius: 8px; margin: 20px 0;">
          <span style="font-size: 32px; font-weight: bold; letter-spacing: 6px; color: #ED1C24;">{{code}}</span>
        </div>
        <p style="font-size: 13px; color: #666;">This code is valid for <strong>10 minutes</strong>. If you did not request a password reset, please secure your account immediately.</p>
        <hr style="border: none; border-top: 1px solid #eee; margin: 20px 0;" />
        <p style="font-size: 11px; color: #999; text-align: center;">Sufra Meal Kits</p>
      </div>
    `,
  },
  {
    key: "ORDER_CONFIRMATION",
    name: "Order Confirmation",
    subject: "Your Sufra Order #{{orderNumber}} Confirmation",
    isSystem: true,
    htmlBody: `
      <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; border: 1px solid #eee; rounded: 12px;">
        <h2 style="color: #ED1C24;">Order Confirmed!</h2>
        <p>Hello <strong>{{customerName}}</strong>,</p>
        <p>Your Sufra order <strong>#{{orderNumber}}</strong> has been received and is being prepared.</p>
        <div style="background-color: #fff9e6; padding: 15px; border-radius: 8px; margin: 20px 0;">
          <p style="margin: 5px 0;"><strong>Total Amount:</strong> {{totalAmount}} EGP</p>
          <p style="margin: 5px 0;"><strong>Payment Method:</strong> {{paymentMethod}}</p>
        </div>
        <p>Thank you for choosing Sufra!</p>
      </div>
    `,
  },
];

export async function seedSystemTemplates() {
  for (const t of SYSTEM_TEMPLATES) {
    await prisma.emailTemplate.upsert({
      where: { key: t.key },
      update: {
        name: t.name,
        subject: t.subject,
        htmlBody: t.htmlBody,
        isSystem: true,
      },
      create: {
        key: t.key,
        name: t.name,
        subject: t.subject,
        htmlBody: t.htmlBody,
        isSystem: true,
      },
    });
  }
}

export interface SendEmailOptions {
  templateKey: string;
  recipientEmail: string;
  variables?: Record<string, string>;
  recipientUserId?: string;
}

export async function sendEmail({
  templateKey,
  recipientEmail,
  variables = {},
  recipientUserId,
}: SendEmailOptions) {
  // Ensure system templates exist
  let template = await prisma.emailTemplate.findUnique({
    where: { key: templateKey },
  });

  if (!template) {
    await seedSystemTemplates();
    template = await prisma.emailTemplate.findUniqueOrThrow({
      where: { key: templateKey },
    });
  }

  const html = renderTemplate(template.htmlBody, variables);
  const subject = renderTemplate(template.subject, variables);

  const sentEmailRecord = await prisma.sentEmail.create({
    data: {
      templateId: template.id,
      recipientUserId: recipientUserId || null,
      recipientEmail: recipientEmail.toLowerCase(),
      status: "QUEUED",
    },
  });

  try {
    const resendResult = await resend.emails.send({
      from: DEFAULT_FROM,
      to: recipientEmail,
      subject,
      html,
    });

    if (resendResult.error) {
      const errMsg = resendResult.error.message || "Resend API error";
      console.error(`[CRITICAL_EMAIL_ERROR] Failed sending from '${DEFAULT_FROM}' to '${recipientEmail}':`, errMsg);
      throw new Error(`EMAIL_DISPATCH_FAILED: ${errMsg}`);
    }

    const providerMessageId = resendResult.data?.id || null;

    await prisma.sentEmail.update({
      where: { id: sentEmailRecord.id },
      data: {
        status: "SENT",
        providerMessageId,
        sentAt: new Date(),
      },
    });

    return { success: true, sentEmailId: sentEmailRecord.id, providerMessageId };
  } catch (err: any) {
    const errorMessage = err?.message || String(err);
    await prisma.sentEmail.update({
      where: { id: sentEmailRecord.id },
      data: {
        status: "FAILED",
        error: errorMessage,
      },
    });

    console.error(`[EmailService] Failed to send email to ${recipientEmail}:`, errorMessage);
    return { success: false, sentEmailId: sentEmailRecord.id, error: errorMessage };
  }
}
