'use client';

import React, { useState } from 'react';
import type { Locale } from '@/lib/i18n.shared';
import { getLocalizedFaqs } from '@/lib/seo/faqData';

interface FAQItem {
  id: number;
  question: string;
  answer: string;
}

interface FAQSectionProps {
  locale?: Locale;
  dict?: Record<string, string>;
  /** Custom FAQ items — if not provided, built-in bilingual FAQs are used */
  items?: FAQItem[];
}

export default function FAQSection({ locale = "en", dict, items }: FAQSectionProps) {
  const [openId, setOpenId] = useState<number | null>(1);
  const isRtl = locale === "ar";

  const faqs = items ?? getLocalizedFaqs(isRtl ? "ar" : "en");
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

                <div
                  className={
                    isOpen
                      ? "pt-2 pb-4 text-gray-600 text-sm sm:text-base leading-relaxed"
                      : "hidden"
                  }
                >
                  {faq.answer}
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}