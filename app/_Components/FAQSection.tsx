'use client';

import React, { useState } from 'react';

interface FAQItem {
  id: number;
  question: string;
  answer: string;
}

const faqs: FAQItem[] = [
  {
    id: 1,
    question: 'What is a meal kit?',
    answer:
      'A meal kit provides pre-portioned ingredients and step-by-step recipes delivered right to your door, making home cooking easy and hassle-free.',
  },
  {
    id: 2,
    question: 'How long will my ingredients stay fresh?',
    answer:
      'Our ingredients are packed in insulated boxes with ice packs to stay fresh for up to 48 hours after delivery. Produce and meats typically last 5–7 days when refrigerated properly.',
  },
  {
    id: 3,
    question: 'How can I select and edit my recipes?',
    answer:
      'You can log in to your account weekly to browse our upcoming menu, swap recipes, change portion sizes, or skip a week whenever needed.',
  },
  {
    id: 4,
    question: 'How does payment work?',
    answer:
      'We operate on a flexible subscription basis. Your card will be billed weekly prior to shipment, and you can pause or cancel anytime.',
  },
];

export default function FAQSection() {
  const [openId, setOpenId] = useState<number | null>(null);

  const toggleFAQ = (id: number) => {
    setOpenId(openId === id ? null : id);
  };

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 font-sans">
      <div className="max-w-4xl mx-auto">
        
        {/* Main Title */}
        <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#EC1C24] text-center tracking-tight mb-10 sm:mb-14">
          Frequently Asked Questions
        </h2>

        {/* FAQ Accordion List */}
        <div className="space-y-6 sm:space-y-8">
          {faqs.map((faq) => {
            const isOpen = openId === faq.id;

            return (
              <div key={faq.id} className="border-b border-transparent">
                <button
                  type="button"
                  onClick={() => toggleFAQ(faq.id)}
                  className="w-full flex items-center justify-between text-left py-2 focus:outline-none group"
                >
                  <span className="text-base sm:text-lg lg:text-xl font-bold text-black group-hover:text-[#EC1C24] transition-colors duration-150 pr-4">
                    {faq.question}
                  </span>

                  {/* Red Plus / Minus Toggle Icon */}
                  <span className="text-[#EC1C24] text-2xl sm:text-3xl font-light leading-none shrink-0 transition-transform duration-200">
                    {isOpen ? '−' : '+'}
                  </span>
                </button>

                {/* Collapsible Answer */}
                {isOpen && (
                  <div className="pt-2 pb-4 text-gray-600 text-sm sm:text-base leading-relaxed transition-all">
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