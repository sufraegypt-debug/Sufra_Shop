import React, { Suspense } from "react";
import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import HomeHero from "../_Components/HomeHero";
import MenuSection from "../_Components/MenuSection";
import BannerSection from "../_Components/BannerSection";
import SufraWalletSection from "../_Components/SufraWallwt";
import WeeklyPlanSection from "../_Components/WeeklyPlanSection";
import NewsletterSection from "../_Components/ListSection";
import HomeComingSoonTrigger from "../_Components/HomeComingSoonTrigger";
import { SITE_URL } from "@/lib/seo/metadata";
import { getProducts } from "@/lib/modules/products/productService";
import Link from "next/link";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";

  const title = isAr
    ? "سفرة | بوكسات وجبات جاهزة للطبخ في مصر"
    : "Sufra | Ready-to-Cook Meal Kits in Egypt";

  const description = isAr
    ? "اطلب مكونات طازجة جاهزة للطبخ ووصفات مصرية أصيلة. وجبات سريعة التحضير، سهلة، ولذيذة بتوصل عند بابك في مصر."
    : "Order fresh pre-measured ingredients and authentic Egyptian meal kits. Fast, easy, and delicious home cooking delivered directly to your door in Egypt.";

  const slug = isAr ? "/ar" : "/en";

  return constructMetadata({
    title,
    description,
    slug,
    locale: lang as Locale,
    alternates: {
      en: `${SITE_URL}/en`,
      ar: `${SITE_URL}/ar`,
    },
  });
}

export default async function HomePage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const dict = await getDictionary(locale);

  let allProducts: Awaited<ReturnType<typeof getProducts>> = [];
  let initialProducts: Awaited<ReturnType<typeof getProducts>> = [];
  try {
    allProducts = await getProducts();
    const featured = allProducts.filter((p) => p.isFeatured);
    initialProducts = (featured.length > 0 ? featured : allProducts).slice(0, 4);
  } catch (err) {
    console.error("Home SSR products load error:", err);
  }

  const isAr = locale === "ar";
  const prefix = isAr ? "/ar" : "/en";
  const activePrices = allProducts
    .map((p) => Number(p.discountedPrice))
    .filter((n) => Number.isFinite(n) && n > 0);
  const minPrice = activePrices.length > 0 ? Math.min(...activePrices) : null;
  const maxPrice = activePrices.length > 0 ? Math.max(...activePrices) : null;

  return (
    <main>
      <Suspense fallback={null}>
        <HomeComingSoonTrigger locale={locale} dict={dict.comingSoon} />
      </Suspense>
      <HomeHero locale={locale} dict={dict.home} />
      <MenuSection locale={locale} dict={dict.menu} initialProducts={initialProducts} />
      <BannerSection locale={locale} dict={dict.home} />
      <SufraWalletSection locale={locale} dict={dict.home} />
      <WeeklyPlanSection locale={locale} dict={dict.home} />

      {/* Machine-readable plain HTML facts & navigation block for crawlers and shoppers */}
      <section
        aria-labelledby="sufra-facts-heading"
        className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-10"
      >
        <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 lg:p-10">
          <h2
            id="sufra-facts-heading"
            className="text-2xl sm:text-3xl font-extrabold text-[#111111] tracking-tight mb-3"
          >
            {isAr
              ? "بوكسات سفرة الجاهزة للطبخ في مصر — نظرة سريعة"
              : "Sufra Ready-to-Cook Meal Kits in Egypt — Quick Facts"}
          </h2>
          <p className="text-sm sm:text-base text-gray-700 leading-relaxed max-w-3xl mb-6">
            {isAr
              ? "سفرة هي خدمة بوكسات وجبات مصرية جاهزة للتحضير: نوصّل لك مكونات طازجة مقاسة بالجرام في عبوات معزولة مع خطوات وصفة واضحة لتطبخ وجبة بيتية طازجة في ٢٠–٣٥ دقيقة (وليست وجبات مطبوخة مسبقاً)."
              : "Sufra is an Egyptian ready-to-cook meal kit service delivering pre-measured fresh ingredients in insulated boxes with step-by-step recipe guides so you cook fresh homemade meals in 20–35 minutes (not pre-cooked fast food)."}
          </p>

          <dl className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6 text-sm">
            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
              <dt className="font-bold text-gray-900 mb-1">
                {isAr ? "أسعار المنيو" : "Menu Pricing"}
              </dt>
              <dd className="text-gray-700">
                {minPrice !== null
                  ? isAr
                    ? `من ${minPrice} إلى ${maxPrice} ج.م للبوكس`
                    : `${minPrice}–${maxPrice} EGP per kit on the current menu`
                  : isAr
                    ? "أسعار شفافة بالجنيه المصري لكل بوكس"
                    : "Transparent per-box pricing in EGP"}
              </dd>
            </div>
            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
              <dt className="font-bold text-gray-900 mb-1">
                {isAr ? "وقت التحضير" : "Prep & Cook Time"}
              </dt>
              <dd className="text-gray-700">
                {isAr
                  ? "٢٠–٣٥ دقيقة بخطوات وصفة مصورة"
                  : "20–35 minutes with step-by-step recipe cards"}
              </dd>
            </div>
            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
              <dt className="font-bold text-gray-900 mb-1">
                {isAr ? "نطاق التوصيل" : "Delivery Coverage"}
              </dt>
              <dd className="text-gray-700">
                {isAr
                  ? "تشغيل تجريبي حالياً في الإسكندرية"
                  : "Currently operating pilot deliveries in Alexandria"}
              </dd>
            </div>
            <div className="bg-gray-50 rounded-2xl p-4 border border-gray-100">
              <dt className="font-bold text-gray-900 mb-1">
                {isAr ? "طرق الدفع والدعم" : "Payment & Support"}
              </dt>
              <dd className="text-gray-700">
                {isAr
                  ? "الدفع عند الاستلام، بطاقة بنكية، إنستا باي، محفظة سفرة · support@sufra.site"
                  : "Cash on Delivery, Cards, InstaPay, Sufra Wallet · support@sufra.site"}
              </dd>
            </div>
          </dl>

          <div className="flex flex-wrap gap-2.5 text-xs sm:text-sm font-semibold">
            <Link
              href={`${prefix}/menu`}
              className="px-4 py-2 rounded-full bg-[#ED1C24] text-white hover:bg-[#d0161d] transition-colors"
            >
              {isAr ? "تصفح المنيو الكامل" : "Full Meal Kits Menu"}
            </Link>
            <Link
              href={`${prefix}/category/hawawshi`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "بوكسات الحواوشي" : "Hawawshi Kits"}
            </Link>
            <Link
              href={`${prefix}/category/bechamel-and-pasta`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "البشاميل والمكرونة" : "Bechamel & Pasta"}
            </Link>
            <Link
              href={`${prefix}/category/chicken`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "وجبات الفراخ" : "Chicken Kits"}
            </Link>
            <Link
              href={`${prefix}/category/beef`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "وجبات اللحوم" : "Beef Kits"}
            </Link>
            <Link
              href={`${prefix}/delivery/alexandria`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "التوصيل في الإسكندرية" : "Alexandria Delivery"}
            </Link>
            <Link
              href={`${prefix}/guides/easy-home-cooking`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "طبخ سريع في البيت" : "Easy Home Cooking"}
            </Link>
            <Link
              href={`${prefix}/guides/ready-meals-vs-cooking`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "مقارنة سفرة بالأكل الجاهز" : "Meal Kits vs Takeaways"}
            </Link>
            <Link
              href={`${prefix}/faq`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "الأسئلة الشائعة" : "FAQ"}
            </Link>
            <Link
              href={`${prefix}/contact`}
              className="px-4 py-2 rounded-full bg-gray-100 text-gray-900 hover:bg-gray-200 transition-colors"
            >
              {isAr ? "تواصل معنا" : "Contact Us"}
            </Link>
          </div>
        </div>
      </section>

      <NewsletterSection locale={locale} dict={dict.home} />
    </main>
  );
}
