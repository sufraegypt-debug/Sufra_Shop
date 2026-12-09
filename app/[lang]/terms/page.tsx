import React from "react";
import Link from "next/link";
import { Metadata } from "next";
import { getDictionary, type Locale } from "@/lib/i18n";
import { constructMetadata } from "@/lib/seo/metadata";
import { notFound } from "next/navigation";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string }>;
}): Promise<Metadata> {
  const { lang } = await params;
  const isAr = lang === "ar";
  return constructMetadata({
    title: isAr ? "الشروط والأحكام — سفرة" : "Terms & Conditions — Sufra",
    description: isAr
      ? "الشروط والأحكام الخاصة باشتراكات وطلبات بوكسات وجبات سفرة."
      : "Terms and conditions of service for Sufra meal kit subscriptions and online ordering.",
    slug: isAr ? "/ar/terms" : "/en/terms",
    locale: isAr ? "ar" : "en",
  });
}

export default async function LocaleTermsPage({
  params,
}: {
  params: Promise<{ lang: string }>;
}) {
  const { lang } = await params;
  if (!["en", "ar"].includes(lang)) notFound();
  const locale = lang as Locale;
  const isAr = locale === "ar";

  // Terms & Conditions stay in formal Modern Standard Arabic (per spec)
  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <main className="flex-grow max-w-4xl mx-auto w-full px-4 sm:px-6 lg:px-8 py-12">
        <div className="mb-10 text-center sm:text-start">
          <h1 id="terms-title" className="text-3xl sm:text-4xl font-extrabold text-gray-900 tracking-tight">
            {isAr ? "الشروط والأحكام" : "Terms & Conditions"}
          </h1>
          <p className="mt-2 text-sm text-gray-500">
            {isAr ? "آخر تحديث: ١ أكتوبر ٢٠٢٦" : "Last updated: October 1, 2026"}
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-6 sm:p-10 space-y-8 text-gray-700 leading-relaxed text-sm sm:text-base">
          {isAr ? (
            // Arabic — formal Modern Standard Arabic per spec
            <>
              <section id="use-of-platform-ar">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">١. استخدام المنصة</h2>
                <p>مرحباً بكم في سفرة. بالوصول إلى تطبيقنا أو موقعنا الإلكتروني أو استخدام خدماتنا، فإنكم توافقون على الالتزام بهذه الشروط. تقدم سفرة صناديق وجبات جاهزة للطبخ وخدمات اشتراك مصممة للاستهلاك المنزلي الشخصي.</p>
              </section>
              <section id="orders-and-payment-ar">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">٢. الطلبات والدفع</h2>
                <p className="mb-2">جميع الأسعار المعروضة على المنصة بالجنيه المصري (جنيه). تقبل سفرة الدفع عند الاستلام، والدفع بالبطاقة الائتمانية، ورصيد محفظة سفرة.</p>
                <p>تُؤكَّد الطلبات عند معالجتها بنجاح. تحتفظ سفرة بالحق في إلغاء الطلبات في حالات نفاد المخزون أو الأعطال التقنية.</p>
              </section>
              <section id="cancellations-and-refunds-ar">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">٣. الإلغاء والاسترداد</h2>
                <p>نظراً للطبيعة القابلة للتلف للمكونات الطازجة، يجب طلب إلغاء الطلبات قبل الشروع في تحضيرها. تُضاف المبالغ المستردة عن المكونات المعيبة أو التالفة إلى محفظة سفرة أو وسيلة الدفع الأصلية بعد المراجعة.</p>
              </section>
              <section id="subscription-terms-ar">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">٤. شروط الاشتراك</h2>
                <p className="mb-2">تتيح خطط اشتراك محفظة سفرة توصيل بوكسات الوجبات بشكل أسبوعي أو كل أسبوعين أو شهري. يمكن للعملاء إيقاف الاشتراك مؤقتاً أو استئنافه أو تعديل وجباتهم أو إلغاء الاشتراك في أي وقت قبل تاريخ الإغلاق الأسبوعي.</p>
                <p>يقتصر كل حساب على خطة اشتراك نشطة واحدة في أي وقت.</p>
              </section>
              <section id="limitation-of-liability-ar">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">٥. حدود المسؤولية</h2>
                <p>تسعى سفرة إلى ضمان الدقة في تصنيف المكونات وتحذيرات الحساسية ومعايير سلامة الغذاء. غير أن المستخدمين مسؤولون عن التحقق من ملصقات المكونات لتجنب مسببات الحساسية الشخصية.</p>
              </section>
              <section id="governing-law-ar">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">٦. القانون الحاكم</h2>
                <p>تخضع هذه الشروط والأحكام وتُفسَّر وفقاً لقوانين جمهورية مصر العربية. تخضع أي إجراءات قانونية تنشأ بموجب هذه الشروط للاختصاص القضائي الحصري للمحاكم المصرية.</p>
              </section>
            </>
          ) : (
            // English — unchanged
            <>
              <section id="use-of-platform">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">1. Use of the Platform</h2>
                <p>Welcome to Sufra. By accessing or using our mobile application, website, and services, you agree to comply with and be bound by these terms. Sufra provides authentic ready-to-cook meal kits and subscription services designed for personal household consumption.</p>
              </section>
              <section id="orders-and-payment">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">2. Orders and Payment</h2>
                <p className="mb-2">All prices displayed on the platform are in Egyptian Pounds (EGP). Sufra accepts Cash on Delivery (COD), credit/debit card payments processed via Paymob, and Sufra Wallet balance.</p>
                <p>Orders are confirmed once successfully processed through our checkout or automated subscription cycle. Sufra reserves the right to cancel orders in cases of stock unavailability or technical anomalies.</p>
              </section>
              <section id="cancellations-and-refunds">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">3. Cancellations and Refunds</h2>
                <p>Due to the perishable nature of fresh ingredients, order cancellations for standard orders must be requested prior to order preparation. Refunds for defective or damaged ingredients will be credited to the user&apos;s Sufra Wallet or original payment method upon review.</p>
              </section>
              <section id="subscription-terms">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">4. Subscription Terms</h2>
                <p className="mb-2">Sufra Wallet subscription plans offer recurring meal kit deliveries on a weekly, biweekly, or monthly schedule. Customers may pause, resume, modify meal selections, or cancel their active subscription plan at any time through their account dashboard prior to the weekly cutoff date.</p>
                <p>Each customer account is limited to one active subscription plan at any given time.</p>
              </section>
              <section id="limitation-of-liability">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">5. Limitation of Liability</h2>
                <p>Sufra strives to ensure accuracy in ingredient categorization, allergy warnings, and food safety standards. However, users are responsible for checking ingredient labels and dietary tags to avoid personal food allergens or intolerances.</p>
              </section>
              <section id="governing-law">
                <h2 className="text-xl font-bold text-gray-900 mb-3 pb-2 border-b border-gray-100">6. Governing Law</h2>
                <p>These Terms &amp; Conditions shall be governed by and construed in accordance with the laws of the Arab Republic of Egypt. Any legal proceedings arising under these terms shall be subject to the exclusive jurisdiction of the Egyptian courts.</p>
              </section>
            </>
          )}
        </div>

        <div className="mt-8 text-center text-xs text-gray-500">
          {isAr ? (
            <>لديك استفسار عن الشروط؟ تواصل معنا على{" "}<Link href="mailto:support@sufra.site" className="text-[#EC1C24] font-medium underline">support@sufra.site</Link></>
          ) : (
            <>Have questions about our terms? Contact our support team at{" "}<Link href="mailto:support@sufra.site" className="text-[#EC1C24] font-medium underline">support@sufra.site</Link></>
          )}
        </div>
      </main>
    </div>
  );
}
