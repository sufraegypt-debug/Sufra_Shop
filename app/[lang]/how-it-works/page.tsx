import React from "react";
import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import { getFAQSchema, getBreadcrumbSchema } from "@/lib/seo/schema";
import StepSection from "../../_Components/StepSection";
import FAQSection from "../../_Components/FAQSection";
import StillHungrySection from "../../_Components/StillHungry";

export const dynamic = "force-dynamic";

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
    slug: isAr ? "/ar/how-it-works" : "/how-it-works",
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

  const faqSchema = getFAQSchema(
    isAr
      ? [
          {
            question: "إيه هو بوكس الوجبة؟",
            answer:
              "بوكس الوجبة بيجيبلك المكونات جاهزة مقاسة مع وصفة خطوة بخطوة، عشان الطبخ في البيت يبقى سهل ومتعة.",
          },
          {
            question: "المكونات بتفضل طازجة لأمتى؟",
            answer:
              "المكونات بتتغلف في علب معزولة مع أكياس تبريد عشان تفضل طازجة لحد ٤٨ ساعة بعد التوصيل.",
          },
          {
            question: "أزاي أختار وصفاتي؟",
            answer:
              "تقدر تدخل حسابك كل أسبوع، تتصفح المنيو الجديد، تغير وصفاتك أو أحجام التقديم.",
          },
          {
            question: "إزاي بيشتغل الدفع؟",
            answer:
              "بندفع بالكاش عند الاستلام، بطاقة، محفظة سفرة، أو تحويل إلكتروني.",
          },
        ]
      : [
          {
            question: "What is a meal kit?",
            answer:
              "A meal kit provides pre-portioned ingredients and step-by-step recipes delivered right to your door, making home cooking easy and hassle-free.",
          },
          {
            question: "How long will my ingredients stay fresh?",
            answer:
              "Our ingredients are packed in insulated boxes with ice packs to stay fresh for up to 48 hours after delivery.",
          },
          {
            question: "How can I select and edit my recipes?",
            answer:
              "You can log in to your account weekly to browse our upcoming menu, swap recipes, change portion sizes, or skip a week whenever needed.",
          },
          {
            question: "How does payment work?",
            answer:
              "We accept Cash on Delivery, card, Sufra Wallet, or E-Wallet transfer.",
          },
        ]
  );

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: isAr ? "الرئيسية" : "Home", url: isAr ? "/ar" : "/" },
    { name: isAr ? "إزاي بتشتغل" : "How It Works", url: isAr ? "/ar/how-it-works" : "/how-it-works" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <StepSection locale={locale} dict={dict.howItWorks} />
      <FAQSection locale={locale} dict={dict.howItWorks} />
      <StillHungrySection locale={locale} dict={dict.howItWorks} />
    </>
  );
}
