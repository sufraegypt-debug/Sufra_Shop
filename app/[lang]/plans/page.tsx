import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getDictionary, type Locale } from "@/lib/i18n";
import { constructMetadata } from "@/lib/seo/metadata";
import PlansClient from "../../_Components/PlansClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  const dict = await getDictionary(isAr ? "ar" : "en");

  return constructMetadata({
    title: dict.plans?.metaTitle || (isAr ? "الخطط الأسبوعية | سفرة" : "Weekly Plans | Sufra"),
    description:
      dict.plans?.metaDesc ||
      (isAr
        ? "استكشف الخطط الأسبوعية في سفرة."
        : "Explore Sufra Weekly Plans: choose your box size, meals per week, and delivery day."),
    slug: isAr ? "/ar/plans" : "/en/plans",
    locale: isAr ? "ar" : "en",
  });
}

export default async function LocalePlansPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const dict = await getDictionary(locale);

  return (
    <PlansClient
      locale={locale}
      dict={dict.plans}
      comingSoonDict={dict.comingSoon}
    />
  );
}
