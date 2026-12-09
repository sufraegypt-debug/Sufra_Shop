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

      <NewsletterSection locale={locale} dict={dict.home} />
    </main>
  );
}
