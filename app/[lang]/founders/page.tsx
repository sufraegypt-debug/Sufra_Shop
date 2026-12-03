import React from "react";
import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import FounderDetailView from "../../_Components/FounderDetailView";

export const dynamic = "force-dynamic";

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
    slug: isAr ? "/ar/founders" : "/founders",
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
  return <FounderDetailView locale={locale} />;
}
