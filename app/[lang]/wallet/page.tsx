import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, type Locale } from "@/lib/i18n";
import { constructMetadata } from "@/lib/seo/metadata";
import WalletClient from "../../_Components/WalletClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  const dict = await getDictionary(isAr ? "ar" : "en");

  return constructMetadata({
    title:
      dict.wallet?.metaTitle ||
      (isAr ? "محفظة سفرة | ميزانية وجباتك والأقساط" : "Sufra Wallet | Your Meal Budget & Installments"),
    description:
      dict.wallet?.metaDesc ||
      (isAr
        ? "استعرض رصيد محفظة سفرة، الخصم الأسبوعي، وجدول الأقساط."
        : "Preview your Sufra Wallet balance, weekly deductions, installment schedule, and recent transactions."),
    slug: isAr ? "/ar/wallet" : "/en/wallet",
    locale: isAr ? "ar" : "en",
  });
}

export default async function LocaleWalletPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const dict = await getDictionary(locale);

  return (
    <WalletClient
      locale={locale}
      dict={dict.wallet}
      comingSoonDict={dict.comingSoon}
    />
  );
}
