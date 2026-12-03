'use client';

import React, { useState } from 'react';
import type { Locale } from '@/lib/i18n.shared';

interface FAQItem {
  id: number;
  question: string;
  answer: string;
}

interface FAQSectionProps {
  locale?: Locale;
  dict?: Record<string, string>;
  /** Custom FAQ items — if not provided, built-in defaults are used */
  items?: FAQItem[];
}

const defaultFaqsEn: FAQItem[] = [
  { id: 1, question: 'What is a meal kit?', answer: 'A meal kit provides pre-portioned ingredients and step-by-step recipes delivered right to your door, making home cooking easy and hassle-free.' },
  { id: 2, question: 'How long will my ingredients stay fresh?', answer: 'Our ingredients are packed in insulated boxes with ice packs to stay fresh for up to 48 hours after delivery. Produce and meats typically last 5–7 days when refrigerated properly.' },
  { id: 3, question: 'How can I select and edit my recipes?', answer: 'You can log in to your account weekly to browse our upcoming menu, swap recipes, change portion sizes, or skip a week whenever needed.' },
  { id: 4, question: 'How does payment work?', answer: 'We accept Cash on Delivery, card, Sufra Wallet, or E-Wallet transfer.' },
];

const defaultFaqsAr: FAQItem[] = [
  { id: 1, question: 'إيه الي في البوكس؟', answer: 'بوكس الوجبة بيجيبلك المكونات جاهزة علي قدك مع وصفة خطوة بخطوة، عشان الطبخ في البيت يبقى سهل وممتع.' },
  { id: 2, question: 'المكونات بتفضل طازجة لأمتى؟', answer: 'المكونات بتتغلف في علب معزولة مع أكياس تبريد عشان تفضل طازجة لحد 48 ساعة بعد التوصيل.' },
  { id: 3, question: 'أزاي أختار بوكسي؟', answer: 'تقدر تدخل حسابك كل أسبوع، تتصفح المنيو الجديد، تغير وصفاتك أو أحجام التقديم.' },
  { id: 4, question: 'إيه طرق الدفع؟', answer: 'بنقبل الدفع عند الاستلام، بطاقة بنكية، محفظة سفرة، أو تحويل إلكتروني.' },
];

export default function FAQSection({ locale = "en", dict, items }: FAQSectionProps) {
  const [openId, setOpenId] = useState<number | null>(null);
  const isRtl = locale === "ar";

  const faqs = items ?? (isRtl ? defaultFaqsAr : defaultFaqsEn);
  const sectionTitle = dict?.faqTitle ?? (isRtl ? "أسئلة شائعة" : "Frequently Asked Questions");

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16">
      <div className="max-w-4xl mx-auto">
        <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#EC1C24] text-center tracking-tight mb-10 sm:mb-14">
          {sectionTitle}
        </h2>

        <div className="space-y-6 sm:space-y-8">
          {faqs.map((faq) => {
            const isOpen = openId === faq.id;
            return (
              <div key={faq.id} className="border-b border-transparent">
                <button
                  type="button"
                  onClick={() => setOpenId(isOpen ? null : faq.id)}
                  className="w-full flex items-center justify-between text-start py-2 focus:outline-none group"
                >
                  <span className="text-base sm:text-lg lg:text-xl font-bold text-black group-hover:text-[#EC1C24] transition-colors duration-150 pe-4">
                    {faq.question}
                  </span>
                  <span className="text-[#EC1C24] text-2xl sm:text-3xl font-light leading-none shrink-0 transition-transform duration-200">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>

                {isOpen && (
                  <div className="pt-2 pb-4 text-gray-600 text-sm sm:text-base leading-relaxed">
                    {faq.answer}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}