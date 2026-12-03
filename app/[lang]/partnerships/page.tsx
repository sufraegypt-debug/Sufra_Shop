import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import PartnershipsClient from "../../partnerships/PartnershipsClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "الشراكات | سفرة" : "Partnerships & B2B Solutions",
    description: isAr
      ? "تعاون مع سفرة في اشتراكات بوكسات الوجبات للشركات، التعاون مع العلامات التجارية، وشراكات سلسلة الغذاء المستدامة في مصر."
      : "Partner with Sufra for corporate meal kit subscriptions, brand collaborations, and sustainable food supply chain partnerships in Egypt.",
    slug: isAr ? "/ar/partnerships" : "/partnerships",
    locale: lang as Locale,
  });
}

export default async function LocalePartnershipsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  return <PartnershipsClient locale={locale} dict={dict.partnerships} />;
}
