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
      ? "بوكسات الطبخ الجاهزة مقابل الأكل الدليفري في الإسكندرية | سفرة"
      : "Meal Kits vs Takeaway Delivery in Alexandria: Cost & Freshness | Sufra",
    description: isAr
      ? "مقارنة عملية بين بوكسات الطبخ الجاهزة من سفرة وطلب الأكل المطبوخ دليفري من حيث النظافة، الطزاجة، والتحكم في التكلفة."
      : "Compare Sufra ready-to-cook meal kits against cooked takeaway delivery and full grocery runs in Alexandria on freshness, portion control, and value.",
    slug: isAr
      ? "/ar/guides/ready-meals-vs-cooking"
      : "/en/guides/ready-meals-vs-cooking",
    locale: isAr ? "ar" : "en",
  });
}

export default async function ReadyMealsVsCookingPage({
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
      name: isAr ? "مقارنة سفرة بالأكل الجاهز" : "Meal Kits vs Takeaway",
      url: `${prefix}/guides/ready-meals-vs-cooking`,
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
            {isAr ? "مقارنة بوكس الطبخ بالأكل الجاهز" : "Meal Kits vs Takeaway"}
          </span>
        </nav>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-4">
          {isAr
            ? "الفرق بين بوكس الطبخ الجاهز (سفرة) والأكل المطبوخ دليفري"
            : "Ready-to-Cook Meal Kits vs Takeaway & Grocery Shopping in Alexandria"}
        </h1>
        <p className="text-base sm:text-lg text-gray-700 leading-relaxed mb-8">
          {isAr
            ? "لما تطلب أكل جاهز دليفري بتدفع ثمن التجهيز والمطعم وغالباً بيوصل سخن في علب بلاستيك بدون تحكم في جودة الزيت أو المكونات. أما شراء كل المكونات من السوبرماركت فبيسيبلك بواقي كتير بتبوظ في الثلاجة. سفرة بتجمع ميزة الأكل البيتي السخن مع راحة التوصيل المبرد."
            : "Cooked delivery offers speed at the cost of reheated textures and restaurant markups, while supermarket runs leave unused produce spoiling in the fridge. Sufra bridges both by delivering exact cold-packed portions ready to cook hot in your own kitchen."}
        </p>

        <div className="overflow-x-auto mb-8 border border-gray-200 rounded-2xl">
          <table className="w-full text-start text-sm">
            <thead className="bg-gray-50 border-b border-gray-200 text-gray-900 font-bold">
              <tr>
                <th className="p-4 text-start">{isAr ? "المعيار" : "Factor"}</th>
                <th className="p-4 text-start">{isAr ? "بوكس سفرة" : "Sufra Meal Kit"}</th>
                <th className="p-4 text-start">{isAr ? "دليفري مطبوخ" : "Cooked Takeaway"}</th>
                <th className="p-4 text-start">{isAr ? "تسوق تقليدي" : "Full Grocery Run"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 text-gray-700">
              <tr>
                <td className="p-4 font-semibold text-gray-900">
                  {isAr ? "التحكم في الزيت والملح" : "Ingredient & Oil Control"}
                </td>
                <td className="p-4">{isAr ? "كامل في بيتك" : "Full control in your pan"}</td>
                <td className="p-4">{isAr ? "لا يوجد" : "None (pre-cooked)"}</td>
                <td className="p-4">{isAr ? "كامل" : "Full"}</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-gray-900">
                  {isAr ? "هدر الطعام" : "Food Waste"}
                </td>
                <td className="p-4">{isAr ? "مقاسات بالجرام بدون هدر" : "Minimal (pre-measured)"}</td>
                <td className="p-4">{isAr ? "علب وبواقي غير متزنة" : "Fixed restaurant portions"}</td>
                <td className="p-4">{isAr ? "مرتفع من العبوات الكبيرة" : "High (unused packs)"}</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-gray-900">
                  {isAr ? "وقت التحضير" : "Prep & Effort"}
                </td>
                <td className="p-4">{isAr ? "٢٠–٣٥ دقيقة" : "20–35 minutes at home"}</td>
                <td className="p-4">{isAr ? "انتظار التوصيل فقط" : "Delivery wait only"}</td>
                <td className="p-4">{isAr ? "تسوق + غسيل + تقطيع" : "60–90+ min incl. shopping"}</td>
              </tr>
              <tr>
                <td className="p-4 font-semibold text-gray-900">
                  {isAr ? "التكلفة للفرد" : "Cost Per Serving"}
                </td>
                <td className="p-4">
                  {/* TODO: Replace with verified per-person EGP calculation once menu baseline copy is unified */}
                  {isAr
                    ? "موضحة لكل بوكس في المنيو (حسب الحجم)"
                    : "Listed per box on live menu (varies by dish & sliders)"}
                </td>
                <td className="p-4">{isAr ? "رسوم خدمة + توصيل" : "Markup + delivery + service fees"}</td>
                <td className="p-4">{isAr ? "تتطلب شراء عبوات كاملة" : "Upfront full-pack spend"}</td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="flex flex-wrap gap-3">
          <Link
            href={`${prefix}/menu`}
            className="bg-[#ED1C24] hover:bg-[#d0161d] text-white font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "شوف الأسعار على المنيو" : "See Live Menu Prices"}
          </Link>
          <Link
            href={`${prefix}/faq`}
            className="bg-white border border-[#ED1C24] text-[#ED1C24] hover:bg-red-50 font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "الأسئلة الشائعة" : "Read FAQ"}
          </Link>
        </div>
      </article>
    </main>
  );
}
