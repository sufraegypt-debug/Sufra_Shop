import { Metadata } from "next";
import { notFound } from "next/navigation";
import { constructMetadata } from "@/lib/seo/metadata";
import { type Locale } from "@/lib/i18n";
import PartnershipApplyClient from "../../../partnerships/apply/PartnershipApplyClient";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "طلب شراكة | سفرة" : "Partnership Application | Sufra",
    description: isAr
      ? "قدّم طلب شراكة مع سفرة لبوكسات الوجبات."
      : "Apply to partner with Sufra for meal kit distribution and corporate perks.",
    slug: isAr ? "/ar/partnerships/apply" : "/en/partnerships/apply",
    locale: lang as Locale,
  });
}

export default async function LocalePartnershipApplyPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  return <PartnershipApplyClient />;
}
