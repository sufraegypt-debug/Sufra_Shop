import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { constructMetadata } from "@/lib/seo/metadata";
import { getBreadcrumbSchema } from "@/lib/seo/structuredData";
import { SEO_CATEGORIES } from "@/lib/seo/categoriesData";
import { getProducts } from "@/lib/modules/products/productService";
import MenuCardImage from "@/app/_Components/MenuCardImage";
import type { Locale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const cat = SEO_CATEGORIES[slug];
  const isAr = lang === "ar";
  if (!cat) {
    return constructMetadata({
      title: isAr ? "الفئة غير موجودة" : "Category Not Found",
      noIndex: true,
      locale: isAr ? "ar" : "en",
      slug: `/${isAr ? "ar" : "en"}/category/${slug}`,
    });
  }

  return constructMetadata({
    title: isAr ? cat.titleAr : cat.titleEn,
    description: isAr ? cat.metaDescAr : cat.metaDescEn,
    slug: `/${isAr ? "ar" : "en"}/category/${cat.slug}`,
    locale: isAr ? "ar" : "en",
    noIndex: cat.noIndex,
  });
}

export default async function CategoryLandingPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const cat = SEO_CATEGORIES[slug];
  if (!cat) notFound();

  const locale = lang as Locale;
  const isAr = locale === "ar";
  const prefix = isAr ? "/ar" : "/en";

  let allProducts: Awaited<ReturnType<typeof getProducts>> = [];
  try {
    allProducts = await getProducts();
  } catch (err) {
    console.error("Category page product load error:", err);
  }

  const matchedProducts = allProducts.filter((p) => {
    const haystack = [
      p.slug,
      p.name,
      p.nameAr,
      p.description,
      p.descriptionAr,
      p.category?.slug,
      p.category?.name,
      p.category?.nameAr,
      ...(p.ingredients || []).map((i) => `${i.name} ${i.nameAr || ""}`),
    ]
      .filter(Boolean)
      .join(" ")
      .toLowerCase();

    return cat.keywords.some((kw) => haystack.includes(kw.toLowerCase()));
  });

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: isAr ? "الرئيسية" : "Home", url: prefix },
    { name: isAr ? "المنيو" : "Menu", url: `${prefix}/menu` },
    { name: isAr ? cat.h1Ar : cat.h1En, url: `${prefix}/category/${cat.slug}` },
  ]);

  return (
    <main className="flex-1 w-full bg-white py-10 sm:py-14">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs sm:text-sm text-gray-500 mb-6">
          <Link href={prefix} className="hover:text-[#ED1C24]">
            {isAr ? "الرئيسية" : "Home"}
          </Link>
          <span aria-hidden="true">/</span>
          <Link href={`${prefix}/menu`} className="hover:text-[#ED1C24]">
            {isAr ? "المنيو" : "Menu"}
          </Link>
          <span aria-hidden="true">/</span>
          <span className="font-semibold text-gray-900">
            {isAr ? cat.titleAr.split("|")[0].trim() : cat.h1En}
          </span>
        </nav>

        <header className="bg-[#FEF9C3] rounded-3xl p-6 sm:p-10 mb-10">
          <span className="inline-block bg-[#ED1C24] text-white text-xs font-bold px-3.5 py-1 rounded-full mb-3">
            {isAr ? `وقت التحضير: ${cat.prepTimeRange}` : `Prep Time: ${cat.prepTimeRange}`}
          </span>
          <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-3">
            {isAr ? cat.h1Ar : cat.h1En}
          </h1>
          <p className="text-base sm:text-lg text-gray-700 max-w-3xl leading-relaxed">
            {isAr ? cat.introAr : cat.introEn}
          </p>
        </header>

        <section aria-labelledby="cat-dishes-heading" className="mb-12">
          <h2 id="cat-dishes-heading" className="text-2xl font-extrabold text-gray-900 mb-6">
            {isAr ? "الوجبات المتاحة في هذه الفئة" : "Available Meal Kits in This Category"}
          </h2>

          {matchedProducts.length > 0 ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
              {matchedProducts.map((item, idx) => {
                const name = isAr && item.nameAr ? item.nameAr : item.name;
                const desc =
                  (isAr
                    ? item.shortDescriptionAr || item.descriptionAr
                    : item.shortDescription || item.description) ||
                  (isAr ? "بوكس وجبة مصرية أصيلة." : "Authentic Egyptian meal kit.");
                return (
                  <Link
                    key={item.id}
                    href={`${prefix}/products/${item.slug}`}
                    className="bg-white border border-gray-200 rounded-2xl p-3 flex flex-col justify-between shadow-xs hover:shadow-md transition-all group"
                  >
                    <MenuCardImage
                      imageUrl={item.imageUrl}
                      altText={name}
                      placeholderName={name}
                      bgVariant={idx % 2 === 0 ? "yellow" : "red"}
                      badgeText={item.discountBadge}
                      badgeVariant={idx % 2 === 0 ? "red" : "yellow"}
                    />
                    <div className="px-1">
                      <h3 className="text-xl font-bold text-gray-900 group-hover:text-[#ED1C24] mb-1">
                        {name}
                      </h3>
                      <p className="text-xs text-gray-600 line-clamp-2 mb-3">{desc}</p>
                      <p className="text-base font-extrabold text-[#111111]" dir="ltr">
                        {item.discountedPrice} {isAr ? "ج.م" : "EGP"}
                      </p>
                    </div>
                  </Link>
                );
              })}
            </div>
          ) : (
            <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6 sm:p-8">
              <p className="text-base text-gray-700 font-medium mb-4">
                {isAr
                  ? "نقوم حالياً بتحديث أطباق هذه الفئة في المنيو الموسمية. يمكنك استكشاف الأطباق المتاحة الآن في المنيو الكامل."
                  : "Dishes in this category are rotating into our upcoming menu release. Browse our currently active meal kits on the menu below."}
              </p>
              <Link
                href={`${prefix}/menu`}
                className="inline-block bg-[#ED1C24] hover:bg-[#d0161d] text-white font-bold px-6 py-3 rounded-full text-sm transition-colors"
              >
                {isAr ? "عرض المنيو المتاح الآن" : "Browse Currently Active Menu"}
              </Link>
            </div>
          )}
        </section>

        <section className="border-t border-gray-200 pt-8">
          <h2 className="text-lg font-bold text-gray-900 mb-3">
            {isAr ? "فئات وصفحات أخرى في سفرة" : "Explore More Meal Kit Categories"}
          </h2>
          <div className="flex flex-wrap gap-2.5 text-sm font-semibold">
            {Object.values(SEO_CATEGORIES)
              .filter((c) => c.slug !== cat.slug)
              .map((other) => (
                <Link
                  key={other.slug}
                  href={`${prefix}/category/${other.slug}`}
                  className="px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-900 transition-colors"
                >
                  {isAr ? other.titleAr.split("|")[0].trim() : other.titleEn.split("|")[0].trim()}
                </Link>
              ))}
            <Link
              href={`${prefix}/delivery/alexandria`}
              className="px-4 py-2 rounded-full bg-gray-100 hover:bg-gray-200 text-gray-900 transition-colors"
            >
              {isAr ? "التوصيل في الإسكندرية" : "Alexandria Delivery"}
            </Link>
          </div>
        </section>
      </div>
    </main>
  );
}
