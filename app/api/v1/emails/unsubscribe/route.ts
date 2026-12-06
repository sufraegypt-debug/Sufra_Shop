import { NextResponse } from "next/server";
import { prisma } from "@/lib/db/prisma";
import { verifyUnsubscribeToken } from "@/lib/modules/notifications/emailRenderer";

export const dynamic = "force-dynamic";

async function performUnsubscribe(email: string) {
  const normalized = email.toLowerCase().trim();

  await prisma.newsletterSubscriber.upsert({
    where: { email: normalized },
    update: { isActive: false },
    create: { email: normalized, isActive: false },
  });

  const user = await prisma.user.findUnique({ where: { email: normalized } });
  if (user) {
    const history = Array.isArray(user.consentHistory) ? [...user.consentHistory] : [];
    history.push({
      consent: false,
      changedAt: new Date().toISOString(),
      source: "Unsubscribe Link",
    });
    await prisma.user.update({
      where: { id: user.id },
      data: {
        marketingConsent: false,
        isSubscribedToNewsletter: false,
        consentUpdatedAt: new Date(),
        consentHistory: history as object[],
      },
    });
  }
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const email = searchParams.get("email") || "";
  const sig = searchParams.get("sig") || "";

  if (!verifyUnsubscribeToken(email, sig)) {
    return new NextResponse(
      `<!doctype html><html><body style="font-family:Poppins,Arial,sans-serif;padding:40px;text-align:center;">
        <h2 style="color:#ED1C24;">Invalid or Expired Link</h2>
        <p>We could not verify this unsubscribe request.</p>
      </body></html>`,
      { status: 400, headers: { "Content-Type": "text/html; charset=utf-8" } }
    );
  }

  await performUnsubscribe(email);

  return new NextResponse(
    `<!doctype html><html lang="ar" dir="rtl"><body style="font-family:Almarai,Poppins,Arial,sans-serif;background:#FAFAFA;color:#111111;padding:40px;text-align:center;">
      <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E8E8E8;border-radius:16px;padding:32px;">
        <h2 style="color:#ED1C24;margin-top:0;">تم إلغاء الاشتراك بنجاح</h2>
        <p>لن تستقبل رسائل تسويقية بعد الآن على البريد <strong>${email}</strong>.</p>
        <p style="color:#6B6B6B;font-size:13px;">You have been unsubscribed from Sufra marketing emails.</p>
      </div>
    </body></html>`,
    { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
  );
}

export async function POST(req: Request) {
  const { searchParams } = new URL(req.url);
  const email = searchParams.get("email") || "";
  const sig = searchParams.get("sig") || "";

  if (!verifyUnsubscribeToken(email, sig)) {
    return NextResponse.json(
      { success: false, error: "INVALID_SIGNATURE" },
      { status: 400 }
    );
  }

  await performUnsubscribe(email);
  return NextResponse.json({ success: true });
}
