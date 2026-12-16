import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, type Locale } from "@/lib/i18n";
import { constructMetadata } from "@/lib/seo/metadata";
import WalletOpenClient from "../../../_Components/WalletOpenClient";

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
      dict.walletOpen?.metaTitle ||
      (isAr ? "افتح محفظتك | سفرة" : "Open your wallet | Sufra"),
    description:
      dict.wallet?.metaDesc ||
      (isAr
        ? "افتح محفظة سفرة وتابع رصيدك ومعاملاتك."
        : "Open your Sufra wallet and follow your balance and transactions."),
    slug: isAr ? "/ar/wallet/open" : "/en/wallet/open",
    locale: isAr ? "ar" : "en",
    noIndex: true,
  });
}

export default async function LocaleWalletOpenPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const dict = await getDictionary(locale);

  return <WalletOpenClient locale={locale} dict={dict.walletOpen} />;
}
