import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { constructMetadata } from "@/lib/seo/metadata";
import { getBreadcrumbSchema } from "@/lib/seo/structuredData";
import type { Locale } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr
      ? "أكلات سريعة وسهلة للطبخ في البيت في ٣٠ دقيقة | سفرة"
      : "Easy 20–35 Minute Egyptian Home Cooking Guide | Sufra",
    description: isAr
      ? "تعلم إزاي تحضر أكل بيتي مصري طازج في ٢٠–٣٥ دقيقة بدون تعب التسوق أو تقطيع المكونات."
      : "How busy households and students in Egypt cook fresh homemade meals in 20–35 minutes without grocery prep waste.",
    slug: isAr ? "/ar/guides/easy-home-cooking" : "/en/guides/easy-home-cooking",
    locale: isAr ? "ar" : "en",
  });
}

export default async function EasyHomeCookingGuidePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const isAr = locale === "ar";
  const prefix = isAr ? "/ar" : "/en";

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: isAr ? "الرئيسية" : "Home", url: prefix },
    {
      name: isAr ? "أكلات سريعة في البيت" : "Easy Home Cooking Guide",
      url: `${prefix}/guides/easy-home-cooking`,
    },
  ]);

  return (
    <main className="flex-1 w-full bg-white py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <article className="max-w-4xl mx-auto px-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 mb-6">
          <Link href={prefix} className="hover:text-[#ED1C24]">
            {isAr ? "الرئيسية" : "Home"}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-gray-900">
            {isAr ? "دليل الطبخ السريع" : "Easy Home Cooking"}
          </span>
        </nav>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-4">
          {isAr
            ? "إزاي تطبخ أكل بيتي مصري في ٢٠–٣٥ دقيقة بعد الشغل أو الجامعة؟"
            : "How to Cook Fresh Egyptian Dinner in 20–35 Minutes at Home"}
        </h1>
        <p className="text-base sm:text-lg text-gray-700 leading-relaxed mb-8">
          {isAr
            ? "السبب الحقيقي إن الطبخ في البيت بياخد وقت طويل مش الوقفة على البوتاجاز — بل التفكير في الوصفة، النزول لشراء مكونات كاملة، والهدر اللي بيفضل في الثلاجة. بوكسات الطبخ الجاهزة بتختصر كل الخطوات دي في ٢٥ دقيقة تسوية مباشرة."
            : "Most weeknight cooking time isn't spent over the stove—it goes into deciding what to cook, shopping multiple aisles, and prepping excess produce that later goes to waste. Pre-portioned meal kits remove grocery planning and measuring altogether."}
        </p>

        <div className="space-y-6 mb-10">
          <section className="bg-gray-50 border border-gray-200 rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[#ED1C24] mb-2">
              {isAr ? "١. مقادير مظبوطة من أول مرة" : "1. Zero Guesswork Measuring"}
            </h2>
            <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
              {isAr
                ? "كل بوكس من سفرة بيوصلك بوزن مضبوط للبروتين والتوابل والصوص والنشويات على قد عدد الأفراد."
                : "Ingredients arrive pre-portioned in grams for exact Egyptian flavor balance without buying full spice jars or oversized packs."}
            </p>
          </section>

          <section className="bg-gray-50 border border-gray-200 rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[#ED1C24] mb-2">
              {isAr ? "٢. خطوات واضحة حتى للمبتدئين" : "2. Beginner-Friendly Visual Steps"}
            </h2>
            <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
              {isAr
                ? "سواء بتجهز حواوشي مقرمش أو مكرونة بشاميل أو وجبة فراخ، خطوات الوصفة والفيديو بتوصلك لنتيجة مضمونة."
                : "Follow numbered step-by-step recipe cards and video guides on each Sufra dish page for consistent results—even if you are cooking alone for the first time."}
            </p>
          </section>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href={`${prefix}/menu`}
            className="bg-[#ED1C24] hover:bg-[#d0161d] text-white font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "اختار طبختك من المنيو" : "Pick Tonight's Dish"}
          </Link>
          <Link
            href={`${prefix}/guides/ready-meals-vs-cooking`}
            className="bg-white border border-[#ED1C24] text-[#ED1C24] hover:bg-red-50 font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "مقارنة مع الأكل الجاهز" : "Compare Meal Kits vs Takeaway"}
          </Link>
        </div>
      </article>
    </main>
  );
}
