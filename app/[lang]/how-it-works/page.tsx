import React from "react";
import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { getFAQSchema, getBreadcrumbSchema } from "@/lib/seo/structuredData";
import { getLocalizedFaqs } from "@/lib/seo/faqData";
import StepSection from "../../_Components/StepSection";
import FAQSection from "../../_Components/FAQSection";
import StillHungrySection from "../../_Components/StillHungry";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "إزاي بتشتغل | سفرة" : "How It Works | Sufra Meal Kits",
    description: isAr
      ? "اعرف إزاي سفرة بتشتغل: اختار بوكس الوجبة المفضل، استلم المكونات الطازجة جاهزة للطبخ، واطبخ وجبة بيتية في أقل من ٣٠ دقيقة."
      : "Learn how Sufra works: choose your favourite Egyptian meal kit recipes, receive fresh pre-measured ingredients, and cook delicious home meals in under 30 minutes.",
    slug: isAr ? "/ar/how-it-works" : "/en/how-it-works",
    locale: lang as Locale,
  });
}

export default async function LocaleHowItWorksPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const isAr = locale === "ar";

  const faqItems = getLocalizedFaqs(locale);
  const faqSchema = getFAQSchema(
    faqItems.map(({ question, answer }) => ({ question, answer }))
  );

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: isAr ? "الرئيسية" : "Home", url: isAr ? "/ar" : "/en" },
    { name: isAr ? "إزاي بتشتغل" : "How It Works", url: isAr ? "/ar/how-it-works" : "/en/how-it-works" },
  ]);

  return (
    <main className="flex-1 w-full bg-white">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-2 text-center">
        <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-[#111111] tracking-tight mb-3">
          {isAr ? "إزاي بوكسات سفرة بتشتغل؟" : "How Sufra Ready-to-Cook Meal Kits Work"}
        </h1>
        <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
          {isAr
            ? "اختار طبختك، استلم المكونات الطازجة مقاسة بالجرام في بوكس معزول، واطبخ في البيت في أقل من ٣٥ دقيقة."
            : "Pick your dish, receive fresh pre-measured ingredients in an insulated box, and cook authentic Egyptian meals in under 35 minutes."}
        </p>
      </section>
      <StepSection locale={locale} dict={dict.howItWorks} />
      <FAQSection locale={locale} dict={dict.howItWorks} />
      <StillHungrySection locale={locale} dict={dict.howItWorks} />
    </main>
  );
}
