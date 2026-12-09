import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound, redirect } from "next/navigation";
import PaymentClient from "../../payment/PaymentClient";
import { ORDERS_ENABLED } from "@/lib/config/features";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "كمّل طلبك — سفرة" : "Payment — Sufra",
    description: isAr
      ? "أكمل طلب بوكس الوجبة بالدفع عند الاستلام أو بطاقة بنكية أو محفظة سفرة أو تحويل إلكتروني."
      : "Complete your meal kit order with Cash on Delivery, Card, Sufra Wallet, or E-Wallet transfer.",
    slug: isAr ? "/ar/payment" : "/en/payment",
    noIndex: true,
    locale: lang as Locale,
  });
}

export default async function LocalePaymentPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  const locale = lang as Locale;
  if (!ORDERS_ENABLED) {
    redirect(`/${locale}?comingSoon=1`);
  }
  const dict = await getDictionary(locale);
  return (
    <PaymentClient
      locale={locale}
      dict={dict.payment}
      comingSoonDict={dict.comingSoon}
    />
  );
}
