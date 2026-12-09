import React from "react";
import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import FounderDetailView from "../../_Components/FounderDetailView";
import { getFounders } from "@/lib/modules/founders/founderService";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "المؤسسون | سفرة" : "Founders | Sufra Meal Kits",
    description: isAr
      ? "تعرّف على المؤسسين خلف سفرة — جايبين بوكسات الوجبات المصرية الأصيلة جاهزة للطبخ لبيتك."
      : "Meet the founders behind Sufra - bringing authentic, ready-to-cook Egyptian meal kits directly to your doorstep.",
    slug: isAr ? "/ar/founders" : "/en/founders",
    locale: lang as Locale,
  });
}

export default async function LocaleFoundersPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  const locale = lang as Locale;
  const founders = await getFounders();
  return <FounderDetailView locale={locale} initialFounder={founders[0] ?? null} />;
}
