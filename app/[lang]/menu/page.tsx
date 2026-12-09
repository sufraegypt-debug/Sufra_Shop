import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import MenuPageClient from "../../_Components/MenuPageClient";
import { getProducts } from "@/lib/modules/products/productService";
import { getCategories } from "@/lib/modules/categories/categoryService";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "المنيو | سفرة" : "Meal Kits Menu | Sufra",
    description: isAr
      ? "تصفّح منيو سفرة الكامل من بوكسات الوجبات المصرية الأصيلة. مكونات طازجة جاهزة للطبخ في البيت."
      : "Browse Sufra's complete menu of authentic Egyptian meal kits. Pre-measured fresh ingredients and recipes for easy home cooking.",
    slug: isAr ? "/ar/menu" : "/en/menu",
    locale: lang as Locale,
  });
}

export default async function LocaleMenuPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  const locale = lang as Locale;
  const dict = await getDictionary(locale);

  let initialProducts: Awaited<ReturnType<typeof getProducts>> = [];
  let initialCategories: Awaited<ReturnType<typeof getCategories>> = [];
  try {
    [initialProducts, initialCategories] = await Promise.all([
      getProducts(),
      getCategories(),
    ]);
  } catch (err) {
    console.error("Menu SSR load error:", err);
  }

  return (
    <MenuPageClient
      locale={locale}
      dict={dict.menu}
      initialProducts={initialProducts as any}
      initialCategories={initialCategories as any}
    />
  );
}
