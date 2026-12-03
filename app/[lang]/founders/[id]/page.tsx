import React from "react";
import { Metadata } from "next";
import { notFound } from "next/navigation";
import { constructMetadata } from "@/lib/seo/metadata";
import { type Locale } from "@/lib/i18n";
import FounderDetailView from "../../../_Components/FounderDetailView";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "تفاصيل المؤسس | سفرة" : "Founder Details | Sufra Meal Kits",
    description: isAr
      ? "تعرّف على قيادة سفرة ورؤيتنا للطبخ البيتي الطازج في مصر."
      : "Learn more about Sufra's leadership and vision for fresh, authentic Egyptian home cooking.",
    slug: isAr ? "/ar/founders" : "/founders",
    locale: lang as Locale,
  });
}

export default async function LocaleFounderDetailPage({
  params,
}: {
  params: Promise<{ lang: string; id: string }>;
}) {
  const { lang, id } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  const locale = lang as Locale;
  return <FounderDetailView founderId={id} locale={locale} />;
}
