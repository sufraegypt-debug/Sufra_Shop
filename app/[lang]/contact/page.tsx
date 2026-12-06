import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { constructMetadata } from "@/lib/seo/metadata";
import { getBreadcrumbSchema } from "@/lib/seo/structuredData";
import TrackedEmailLink from "@/app/_Components/TrackedEmailLink";
import type { Locale } from "@/lib/i18n";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "تواصل مع سفرة | خدمة العملاء" : "Contact Sufra | Customer Support",
    description: isAr
      ? "تواصل مع فريق دعم عملاء سفرة لمتابعة الطلبات والاستفسارات العامة أو طلبات الشراكات."
      : "Contact Sufra customer support at support@sufra.site for orders, delivery questions in Alexandria, or partnerships.",
    slug: isAr ? "/ar/contact" : "/en/contact",
    locale: isAr ? "ar" : "en",
  });
}

export default async function ContactPage({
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
    { name: isAr ? "تواصل معنا" : "Contact Us", url: `${prefix}/contact` },
  ]);

  return (
    <main className="flex-1 w-full bg-white py-10 sm:py-16">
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
            {isAr ? "تواصل معنا" : "Contact Us"}
          </span>
        </nav>

        <h1 className="text-3xl sm:text-4xl font-extrabold text-[#111111] tracking-tight mb-4">
          {isAr ? "تواصل مع فريق سفرة" : "Contact Sufra Customer Support"}
        </h1>
        <p className="text-base sm:text-lg text-gray-600 mb-10 max-w-2xl">
          {isAr
            ? "فريقنا جاهز لمساعدتك بخصوص طلبات بوكسات الوجبات أو التوصيل في الإسكندرية أو استفسارات الشراكات."
            : "Reach our team for order assistance, Alexandria delivery inquiries, or B2B partnership questions."}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-10">
          <section className="bg-white border border-gray-200 rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[#ED1C24] mb-2">
              {isAr ? "الطلبات ودعم العملاء" : "Orders & Customer Care"}
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              {isAr
                ? "للاستفسار عن طلب حالي، تعديل عنوان، أو الإبلاغ عن مشكلة في المكونات."
                : "For help with an active order, delivery updates, or missing/damaged ingredients."}
            </p>
            <TrackedEmailLink
              email="support@sufra.site"
              className="inline-block font-bold text-base text-[#111111] underline hover:text-[#ED1C24]"
            />
          </section>

          <section className="bg-white border border-gray-200 rounded-2xl p-6">
            <h2 className="text-xl font-bold text-[#ED1C24] mb-2">
              {isAr ? "الاستفسارات العامة والشراكات" : "General Inquiries & Partnerships"}
            </h2>
            <p className="text-sm text-gray-600 mb-4">
              {isAr
                ? "للتعاون التجاري، اشتراكات الشركات، والصحافة."
                : "For corporate meal boxes, collaborations, media, or general questions."}
            </p>
            <TrackedEmailLink
              email="hello@sufra.site"
              className="inline-block font-bold text-base text-[#111111] underline hover:text-[#ED1C24]"
            />
          </section>
        </div>

        <section className="bg-gray-50 border border-gray-200 rounded-2xl p-6 mb-10">
          <h2 className="text-lg font-bold text-gray-900 mb-2">
            {isAr ? "نطاق الخدمة وساعات العمل" : "Operating Area & Support Details"}
          </h2>
          <ul className="space-y-2 text-sm text-gray-700">
            <li>
              {isAr
                ? "المنطقة الحالية: الإسكندرية، مصر (تشغيل تجريبي)"
                : "Current service area: Alexandria, Egypt (pilot launch)"}
            </li>
            <li>
              {/* TODO: Replace with verified Egypt support phone/WhatsApp number */}
              {isAr
                ? "رقم الهاتف / واتساب: [سيتم نشر رقم خدمة العملاء المعتمد قريباً]"
                : "Phone / WhatsApp: [Verified Egypt customer support number coming soon]"}
            </li>
          </ul>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            href={`${prefix}/faq`}
            className="bg-[#ED1C24] hover:bg-[#d0161d] text-white font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "اقرأ الأسئلة الشائعة" : "Read Frequently Asked Questions"}
          </Link>
          <Link
            href={`${prefix}/partnerships/apply`}
            className="bg-white border border-[#ED1C24] text-[#ED1C24] hover:bg-red-50 font-bold px-6 py-3 rounded-full text-sm transition-colors"
          >
            {isAr ? "تقديم طلب شراكة" : "Apply for a Partnership"}
          </Link>
        </div>
      </div>
    </main>
  );
}
