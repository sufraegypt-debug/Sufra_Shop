import React from "react";
import { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { constructMetadata } from "@/lib/seo/metadata";
import type { Locale } from "@/lib/i18n.shared";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "عن سفرة | بوكسات وجبات جاهزة للطبخ في مصر" : "About Sufra | Ready-to-Cook Meal Kits in Egypt",
    description: isAr
      ? "سفرة بتوصّل مكونات طازجة متوزنة بالجرام في عبوات محكمة مع وصفة مكتوبة، وتطبخ وجبة بيتية في ٢٠–٣٠ دقيقة. سعر البوكس من ٩٠ لـ١٢٥ ج.م، والتوصيل في الإسكندرية."
      : "Sufra delivers fresh ingredients pre-measured in grams in sealed pouches with a written recipe, so you cook a home meal in 20-30 minutes. Boxes cost 90-125 EGP, delivered in Alexandria.",
    slug: isAr ? "/ar/about" : "/en/about",
    locale: lang as Locale,
  });
}

export default async function LocaleAboutPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const isAr = locale === "ar";
  const prefix = isAr ? "/ar" : "/en";

  const todo = (text: string) => (
    <span className="inline-block rounded-xl border border-[#FFEB3B] bg-[#FFEB3B]/25 px-3 py-1.5 text-xs font-bold text-[#111111]">
      [TODO: {text}]
    </span>
  );

  return (
    <main className="flex-1 w-full bg-white">
      {/* Hero */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pt-10 pb-6 text-center">
        <span className="inline-block px-3 py-1 rounded-full bg-[#FFEB3B] text-[#111111] text-xs font-bold tracking-wide mb-4">
          {isAr ? "من مطبخنا لمطبخك" : "From our kitchen to yours"}
        </span>
        <h1 className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-[#111111] tracking-tight mb-3">
          {isAr ? "عن سفرة" : "About Sufra"}
        </h1>
        <p className="text-base sm:text-lg text-gray-600 max-w-2xl mx-auto">
          {isAr
            ? "بوكسات أكل بيتي جاهزة للطبخ: إحنا بنجهّز المكونات، وانت بتطبخ الوجبة في بيتك."
            : "Home-cooking meal boxes: we prep the ingredients, you cook the meal at home."}
        </p>
      </section>

      {/* Three numbers */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-2">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-white border border-gray-200 rounded-3xl p-6 text-center shadow-sm">
            <div className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-1">
              {isAr ? "٩٠–١٢٥ ج.م" : "90-125 EGP"}
            </div>
            <div className="text-sm font-bold text-gray-900 mb-1">
              {isAr ? "سعر البوكس" : "Price per box"}
            </div>
            <div className="text-xs text-gray-600">
              {isAr ? "على المنيو الحالي" : "On the current menu"}
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-3xl p-6 text-center shadow-sm">
            <div className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-1">
              {isAr ? "٢٠–٣٠ دقيقة" : "20-30 min"}
            </div>
            <div className="text-sm font-bold text-gray-900 mb-1">
              {isAr ? "وقت التحضير والطبخ" : "Prep and cook time"}
            </div>
            <div className="text-xs text-gray-600">
              {isAr ? "بخطوات وصفة مكتوبة" : "With a written recipe"}
            </div>
          </div>
          <div className="bg-white border border-gray-200 rounded-3xl p-6 text-center shadow-sm">
            <div className="text-2xl sm:text-3xl font-extrabold text-[#ED1C24] mb-1">
              {isAr ? "الإسكندرية" : "Alexandria"}
            </div>
            <div className="text-sm font-bold text-gray-900 mb-1">
              {isAr ? "منطقة التوصيل" : "Delivery area"}
            </div>
            <div className="text-xs text-gray-600">
              {isAr ? "تشغيل تجريبي حالياً" : "Pilot deliveries today"}
            </div>
          </div>
        </div>
      </section>

      {/* What Sufra is */}
      <section className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#111111] mb-3">
          {isAr ? "إيه هي سفرة؟" : "What Sufra is"}
        </h2>
        <div className="h-1 w-12 rounded-full bg-[#FFEB3B] mb-4" />
        <p className="text-sm sm:text-base text-gray-700 leading-relaxed mb-3">
          {isAr
            ? "سفرة خدمة بوكسات وجبات جاهزة للطبخ في مصر. كل بوكس فيه مكونات طازجة متوزنة بالجرام ومقفولة في عبوات محكمة، ومعاها وصفة مكتوبة بخطوات واضحة."
            : "Sufra is an Egyptian meal-kit service for home cooking. Every box holds fresh ingredients already weighed in grams and sealed in pouches, plus a written recipe with clear steps."}
        </p>
        <p className="text-sm sm:text-base text-gray-700 leading-relaxed">
          {isAr
            ? "انت اللي بتطبخ، في بيتك، في ٢٠–٣٠ دقيقة. مفيش اشتراك ومفيش حد أدنى: بوكس واحد كفاية."
            : "You cook it yourself, at home, in 20-30 minutes. No subscription and no minimum: a single box is fine."}
        </p>
      </section>

      {/* What is in the box */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-4">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#111111] mb-3">
          {isAr ? "إيه اللي جوه كل بوكس؟" : "What is in every box"}
        </h2>
        <div className="h-1 w-12 rounded-full bg-[#FFEB3B] mb-5" />
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100">
            <div className="text-sm font-bold text-gray-900 mb-1">
              {isAr ? "مكونات متوزنة بالجرام" : "Ingredients measured in grams"}
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">
              {isAr
                ? "كل مكوّن مقاس بالجرام ومقفول في عبوة محكمة، جاهز للطبخ من غير أي تجهيز."
                : "Every ingredient is weighed and sealed in its own pouch, ready to cook with no prep work."}
            </p>
          </div>
          <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100">
            <div className="text-sm font-bold text-gray-900 mb-1">
              {isAr ? "وصفة مكتوبة" : "A written recipe"}
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">
              {isAr
                ? "خطوات واضحة مكتوبة مع البوكس، تمشي عليها وتطبخ الوجبة."
                : "Clear written steps come in the box, so you just follow them and cook."}
            </p>
          </div>
          <div className="bg-gray-50 rounded-2xl p-5 border border-gray-100">
            <div className="text-sm font-bold text-gray-900 mb-1">
              {isAr ? "من غير اشتراك" : "No subscription"}
            </div>
            <p className="text-sm text-gray-700 leading-relaxed">
              {isAr
                ? "اطلب بوكس واحد وقت ما تحب، من غير التزام شهري."
                : "Order one box whenever you like, with no monthly commitment."}
            </p>
          </div>
        </div>
      </section>

      {/* Delivery */}
      <section className="w-full max-w-3xl mx-auto px-4 sm:px-6 py-8">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#111111] mb-3">
          {isAr ? "بنوصّل فين؟" : "Where we deliver"}
        </h2>
        <div className="h-1 w-12 rounded-full bg-[#FFEB3B] mb-4" />
        <p className="text-sm sm:text-base text-gray-700 leading-relaxed mb-4">
          {isAr
            ? "بنوصّل حالياً في الإسكندرية، في تشغيل تجريبي بمنطقة توصيل محدودة."
            : "We currently deliver in Alexandria, with pilot runs over a limited delivery area."}
        </p>
        <div className="flex flex-wrap gap-2">
          {todo(isAr ? "مصاريف التوصيل بالظبط" : "exact delivery fee")}
          {todo(isAr ? "مواعيد قفل الطلبات" : "order cutoff times")}
        </div>
      </section>

      {/* Contact */}
      <section className="w-full max-w-3xl mx-auto px-4 sm:px-6 pb-10">
        <h2 className="text-xl sm:text-2xl font-extrabold text-[#111111] mb-3">
          {isAr ? "كلمنا" : "Talk to us"}
        </h2>
        <div className="h-1 w-12 rounded-full bg-[#FFEB3B] mb-4" />
        <p className="text-sm sm:text-base text-gray-700 leading-relaxed mb-2">
          {isAr ? "الطلبات والمساعدة: " : "Orders and help: "}
          <a href="mailto:support@sufra.site" className="font-semibold text-[#ED1C24] underline">
            support@sufra.site
          </a>
        </p>
        <p className="text-sm sm:text-base text-gray-700 leading-relaxed mb-4">
          {isAr ? "استفسارات عامة: " : "General questions: "}
          <a href="mailto:hello@sufra.site" className="font-semibold text-[#ED1C24] underline">
            hello@sufra.site
          </a>
        </p>
        <div className="flex flex-wrap gap-2">
          {todo(isAr ? "رقم تليفون الدعم" : "support phone number")}
        </div>
      </section>

      {/* CTA */}
      <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 pb-14">
        <div className="rounded-3xl bg-[#ED1C24] px-6 py-10 text-center">
          <h2 className="text-xl sm:text-2xl font-extrabold text-white mb-5">
            {isAr ? "جاهز تجرب أول بوكس؟" : "Ready to try your first box?"}
          </h2>
          <div className="flex flex-wrap items-center justify-center gap-3">
            <Link
              href={`${prefix}/menu`}
              className="px-6 py-3 rounded-full bg-white text-[#ED1C24] font-bold text-sm hover:opacity-90 transition-opacity"
            >
              {isAr ? "تصفح المنيو" : "Browse the menu"}
            </Link>
            <Link
              href={`${prefix}/how-it-works`}
              className="px-6 py-3 rounded-full bg-[#FFEB3B] text-[#111111] font-bold text-sm hover:opacity-90 transition-opacity"
            >
              {isAr ? "إزاي بتشتغل" : "How it works"}
            </Link>
          </div>
        </div>
      </section>
    </main>
  );
}
