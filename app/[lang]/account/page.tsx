import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, type Locale } from "@/lib/i18n";
import { constructMetadata } from "@/lib/seo/metadata";
import AccountClient from "../../_Components/AccountClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  const dict = await getDictionary(isAr ? "ar" : "en");

  return constructMetadata({
    title: dict.account?.metaTitle || (isAr ? "حسابي | سفرة" : "My account | Sufra"),
    description:
      dict.account?.metaDesc ||
      (isAr
        ? "استعرض ملفك الشخصي وطلباتك السابقة وبيانات حسابك في سفرة."
        : "View your Sufra profile, weekly plan presets, past orders, Sufra Wallet preview, and account details."),
    slug: isAr ? "/ar/account" : "/en/account",
    noIndex: true,
    locale: isAr ? "ar" : "en",
  });
}

export default async function LocaleAccountPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const dict = await getDictionary(locale);

  return <AccountClient locale={locale} dict={dict.account} />;
}
