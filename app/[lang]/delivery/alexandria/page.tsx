import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { constructMetadata } from "@/lib/seo/metadata";
import { getBreadcrumbSchema } from "@/lib/seo/structuredData";
import { getProducts } from "@/lib/modules/products/productService";
import type { Locale } from "@/lib/i18n";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr
      ? "توصيل بوكسات الوجبات في الإسكندرية | سفرة"
      : "Meal Kit Delivery in Alexandria, Egypt | Sufra",
    description: isAr
      ? "تعرف على خدمة توصيل سفرة لبوكسات الطبخ الطازجة والمبردة في الإسكندرية: التغليف الحراري، طرق الدفع، وكيفية الطلب."
      : "Learn how Sufra delivers chilled ready-to-cook Egyptian meal kits in Alexandria: insulated ice-pack boxes, payment methods, and live dishes.",
    slug: isAr ? "/ar/delivery/alexandria" : "/en/delivery/alexandria",
    locale: isAr ? "ar" : "en",
  });
}

export default async function AlexandriaDeliveryPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const isAr = locale === "ar";
  const prefix = isAr ? "/ar" : "/en";

  let products: Awaited<ReturnType<typeof getProducts>> = [];
  try {
    products = await getProducts();
  } catch (err) {
    console.error("Alexandria delivery page load error:", err);
  }

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: isAr ? "الرئيسية" : "Home", url: prefix },
    {
      name: isAr ? "التوصيل في الإسكندرية" : "Alexandria Delivery",
      url: `${prefix}/delivery/alexandria`,
    },
  ]);

  return (
    <main className="flex-1 w-full bg-white py-10 sm:py-14">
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
            {isAr ? "التوصيل في الإسكندرية" : "Alexandria Delivery"}
          </span>
        </nav>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-4">
          {isAr
            ? "توصيل بوكسات سفرة الجاهزة للطبخ في الإسكندرية"
            : "Ready-to-Cook Meal Kit Delivery in Alexandria"}
        </h1>
        <p className="text-base sm:text-lg text-gray-700 leading-relaxed mb-8">
          {isAr
            ? "بدأت سفرة المرحلة التجريبية للتوصيل في محافظة الإسكندرية لتوصيل مكونات الطبخ الطازجة المقاسة بالجرام في بوكسات معزولة حرارياً إلى باب بيتك."
            : "Sufra operates its pilot delivery service in Alexandria, Egypt—bringing chilled, pre-measured Egyptian meal kit ingredients directly to your door in insulated boxes."}
        </p>

        <section className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[#ED1C24] mb-2">
              {isAr ? "سلسلة التبريد والطزاجة" : "Cold-Chain Insulated Packaging"}
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              {isAr
                ? "كل بوكس بيوصل مغلف بعزل حراري مع أكياس تبريد للحفاظ على المكونات واللحوم الحلال طازجة حتى ٤٨ ساعة."
                : "Every Sufra order ships in an insulated box with chilled ice packs designed to keep fresh produce and halal meat protected for up to 48 hours."}
            </p>
          </div>
          <div className="bg-gray-50 border border-gray-200 rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[#ED1C24] mb-2">
              {isAr ? "المناطق ورسوم التوصيل" : "Districts & Delivery Fees"}
            </h2>
            <p className="text-sm text-gray-700 leading-relaxed">
              {/* TODO: Replace with verified Alexandria district coverage, delivery fee in EGP, and order cutoff windows */}
              {isAr
                ? "التغطية الحالية تركز على الإسكندرية. [TODO: إضافة قائمة أحياء الإسكندرية، رسوم التوصيل بالجنيه، ومواعيد الشحن المؤكدة]."
                : "Pilot deliveries focus on Alexandria districts. [TODO: confirm published district list, exact EGP delivery fee, and daily order cutoff times]."}
            </p>
          </div>
        </section>

        {products.length > 0 && (
          <section className="mb-10">
            <h2 className="text-2xl font-extrabold text-gray-900 mb-4">
              {isAr ? "اطلب الآن في الإسكندرية" : "Available Boxes to Order"}
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              {products.map((p) => (
                <Link
                  key={p.id}
                  href={`${prefix}/products/${p.slug}`}
                  className="border border-gray-200 rounded-2xl p-4 hover:border-[#ED1C24] transition-colors flex items-center justify-between"
                >
                  <span className="font-bold text-gray-900">
                    {isAr && p.nameAr ? p.nameAr : p.name}
                  </span>
                  <span className="font-extrabold text-[#ED1C24]" dir="ltr">
                    {p.discountedPrice} {isAr ? "ج.م" : "EGP"}
                  </span>
                </Link>
              ))}
            </div>
          </section>
        )}

        <div className="flex flex-wrap gap-3">
          <Link
            href={`${prefix}/menu`}
            className="bg-[#ED1C24] hover:bg-[#d0161d] text-white font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "تصفح المنيو الكامل" : "Explore Full Menu"}
          </Link>
          <Link
            href={`${prefix}/contact`}
            className="bg-white border border-[#ED1C24] text-[#ED1C24] hover:bg-red-50 font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "اسأل عن منطقتك" : "Ask About Your District"}
          </Link>
        </div>
      </div>
    </main>
  );
}
