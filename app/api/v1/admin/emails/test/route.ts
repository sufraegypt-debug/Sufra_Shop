import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import {
  getEmailSenderSettings,
  getResendClient,
} from "@/lib/modules/notifications/emailService";
import {
  buildUnsubscribeUrl,
  renderEmailPreview,
} from "@/lib/modules/notifications/emailRenderer";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const SendTestSchema = z.object({
  subject: z.string().min(1),
  htmlBody: z.string().min(1),
  variables: z.record(z.string(), z.string()).optional(),
  locale: z.enum(["en", "ar"]).default("ar"),
  isMarketing: z.boolean().default(true),
});

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "marketing.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const parsed = SendTestSchema.parse(body);

    const senderCfg = await getEmailSenderSettings();
    const fromHeader = parsed.isMarketing
      ? `${senderCfg.marketingFromName} <${senderCfg.marketingFromEmail}>`
      : `${senderCfg.transactionalFromName} <${senderCfg.transactionalFromEmail}>`;

    const rendered = renderEmailPreview({
      subject: parsed.subject,
      htmlBody: parsed.htmlBody,
      variables: {
        fullName: adminUser.fullName,
        customerName: adminUser.fullName,
        orderNumber: "SUFRA-TEST-1024",
        totalAmount: "245.00",
        paymentMethod: "COD",
        code: "482910",
        unsubscribeUrl: buildUnsubscribeUrl(adminUser.email),
        ...(parsed.variables || {}),
      },
      dir: parsed.locale === "ar" ? "rtl" : "ltr",
      isTestBanner: true,
    });

    const result = await getResendClient().emails.send({
      from: fromHeader,
      replyTo: !parsed.isMarketing ? senderCfg.transactionalReplyTo : undefined,
      to: adminUser.email,
      subject: rendered.subject,
      html: rendered.html,
    });

    if (result.error) {
      return NextResponse.json(
        {
          success: false,
          error: "EMAIL_PROVIDER_ERROR",
          message: result.error.message || "Provider rejected test send.",
        },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Test email dispatched to ${adminUser.email}`,
      data: {
        recipientEmail: adminUser.email,
        fromAddress: fromHeader,
        providerMessageId: result.data?.id || null,
      },
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Failed to send test email.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
