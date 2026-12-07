import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { constructMetadata } from "@/lib/seo/metadata";
import { getFAQSchema, getBreadcrumbSchema } from "@/lib/seo/structuredData";
import { getLocalizedFaqs } from "@/lib/seo/faqData";
import type { Locale } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "الأسئلة الشائعة عن سفرة | سفرة مصر" : "Frequently Asked Questions | Sufra Egypt",
    description: isAr
      ? "إجابات مباشرة حول بوكسات سفرة الجاهزة للطبخ في مصر: الحلال، حفظ المكونات، التوصيل في الإسكندرية، طرق الدفع، والتعديل."
      : "Direct answers about Sufra ready-to-cook meal kits in Egypt: halal sourcing, freshness, prep times, Alexandria delivery, payment methods, and customization.",
    slug: isAr ? "/ar/faq" : "/en/faq",
    locale: isAr ? "ar" : "en",
  });
}

export default async function FaqPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const isAr = locale === "ar";
  const prefix = isAr ? "/ar" : "/en";
  const faqs = getLocalizedFaqs(locale);

  const faqSchema = getFAQSchema(
    faqs.map(({ question, answer }) => ({ question, answer }))
  );
  const breadcrumbSchema = getBreadcrumbSchema([
    { name: isAr ? "الرئيسية" : "Home", url: prefix },
    { name: isAr ? "الأسئلة الشائعة" : "FAQ", url: `${prefix}/faq` },
  ]);

  return (
    <main className="flex-1 w-full bg-white py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <div className="max-w-4xl mx-auto px-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 mb-6">
          <Link href={prefix} className="hover:text-[#ED1C24]">
            {isAr ? "الرئيسية" : "Home"}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-gray-900">
            {isAr ? "الأسئلة الشائعة" : "FAQ"}
          </span>
        </nav>

        <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#111111] tracking-tight mb-4">
          {isAr
            ? "الأسئلة الشائعة حول بوكسات سفرة"
            : "Sufra Meal Kits — Frequently Asked Questions"}
        </h1>
        <p className="text-base sm:text-lg text-gray-600 mb-10">
          {isAr
            ? "كل ما تحتاج معرفته عن جودة المكونات، مدة التحضير، التوصيل في الإسكندرية، والدفع."
            : "Clear answers on halal sourcing, packaging freshness, cooking times, Alexandria delivery, and ordering."}
        </p>

        <div className="space-y-6">
          {faqs.map((faq) => (
            <section
              key={faq.id}
              className="bg-white border border-gray-200 rounded-2xl p-6"
            >
              <h2 className="text-lg sm:text-xl font-bold text-[#111111] mb-2">
                {faq.question}
              </h2>
              <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
                {faq.answer}
              </p>
            </section>
          ))}
        </div>

        <div className="mt-10 flex flex-wrap gap-3">
          <Link
            href={`${prefix}/menu`}
            className="bg-[#ED1C24] hover:bg-[#d0161d] text-white font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "تصفح المنيو" : "Browse Meal Kits Menu"}
          </Link>
          <Link
            href={`${prefix}/contact`}
            className="bg-white border border-[#ED1C24] text-[#ED1C24] hover:bg-red-50 font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "تواصل مع الدعم" : "Contact Support"}
          </Link>
        </div>
      </div>
    </main>
  );
}
