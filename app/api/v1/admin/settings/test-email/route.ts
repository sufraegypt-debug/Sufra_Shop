import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { getEmailSenderSettings, getResendClient } from "@/lib/modules/notifications/emailService";
import { z, ZodError } from "zod";

export const dynamic = "force-dynamic";

const TestAddressSchema = z.object({
  channel: z.enum(["TRANSACTIONAL", "MARKETING"]),
  recipientEmail: z.string().email().optional(),
});

export async function POST(req: Request) {
  const adminUser = await requireAdminAccess(req, "settings.write");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const body = await req.json();
    const parsed = TestAddressSchema.parse(body);
    const settings = await getEmailSenderSettings();

    const toEmail = parsed.recipientEmail || adminUser.email;
    const isTrans = parsed.channel === "TRANSACTIONAL";
    const fromHeader = isTrans
      ? `${settings.transactionalFromName} <${settings.transactionalFromEmail}>`
      : `${settings.marketingFromName} <${settings.marketingFromEmail}>`;

    const res = await getResendClient().emails.send({
      from: fromHeader,
      replyTo: isTrans ? settings.transactionalReplyTo : undefined,
      to: toEmail,
      subject: `[Sufra Settings Test] ${parsed.channel} Sender Verification`,
      html: `<div style="font-family:Poppins,Arial,sans-serif;padding:24px;border:1px solid #E8E8E8;border-radius:12px;">
        <h2 style="color:#ED1C24;">Sender Verification Test</h2>
        <p>Channel: <strong>${parsed.channel}</strong></p>
        <p>From: <code>${fromHeader}</code></p>
        ${isTrans ? `<p>Reply-To: <code>${settings.transactionalReplyTo}</code></p>` : ""}
      </div>`,
    });

    if (res.error) {
      return NextResponse.json(
        { success: false, error: "EMAIL_PROVIDER_ERROR", message: res.error.message },
        { status: 502 }
      );
    }

    return NextResponse.json({
      success: true,
      message: `Test dispatched from ${fromHeader} to ${toEmail}`,
      data: { id: res.data?.id || null, fromHeader, toEmail },
    });
  } catch (error: unknown) {
    if (error instanceof ZodError) {
      return NextResponse.json(
        { success: false, error: "VALIDATION_ERROR", details: error.issues },
        { status: 400 }
      );
    }
    const message = error instanceof Error ? error.message : "Test send failed.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
