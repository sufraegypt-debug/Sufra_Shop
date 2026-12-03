import React from 'react';
import Image from 'next/image';
import Box from '@/public/Box.svg';
import Labtop from '@/public/Labtop.svg';
import Person from '@/public/Person.svg';
import type { Locale } from '@/lib/i18n.shared';

interface StepSectionProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

export default function StepSection({ locale = "en", dict }: StepSectionProps) {
  const isRtl = locale === "ar";

  const steps = [
    {
      id: 1,
      title: dict?.step1Title ?? (isRtl ? "اختار" : "You pick your Meal Kit And Customize It"),
      desc:  dict?.step1Desc  ?? "",
      imageSrc: Labtop,
      imageAlt: isRtl ? "كمبيوتر مع فلفل" : "Laptop with chili pepper icon",
    },
    {
      id: 2,
      title: dict?.step2Title ?? (isRtl ? "استلم" : "We bring the ingredients in an insulated box"),
      desc:  dict?.step2Desc  ?? "",
      imageSrc: Box,
      imageAlt: isRtl ? "صندوق توصيل عازل" : "Red insulated delivery box",
    },
    {
      id: 3,
      title: dict?.step3Title ?? (isRtl ? "اطبخ" : "You cook and feel like a dinnertime wizard"),
      desc:  dict?.step3Desc  ?? "",
      imageSrc: Person,
      imageAlt: isRtl ? "شخص يطبخ" : "Person cooking with pan",
    },
  ];

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center">
      <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#EC1C24] tracking-tight mb-12 sm:mb-16">
        {isRtl ? "بسيطة زي كده..." : "As easy as ..."}
      </h2>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-12 lg:gap-16 items-start max-w-5xl mx-auto">
        {steps.map((step) => (
          <div key={step.id} className="flex flex-col items-center text-center group">
            {/* Step number — always Western digit per spec */}
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#FFEB3B] text-black font-extrabold text-lg sm:text-xl flex items-center justify-center shadow-sm mb-6">
              {step.id}
            </div>

            <div className="relative w-36 h-36 sm:w-44 sm:h-44 mb-6 flex items-center justify-center">
              <Image
                src={step.imageSrc}
                alt={step.imageAlt}
                fill
                priority
                className="object-contain"
              />
            </div>

            <p className="text-black font-bold text-sm sm:text-base leading-snug max-w-[220px]">
              {step.title}
            </p>
            {step.desc && (
              <p className="text-gray-600 text-sm leading-relaxed mt-2 max-w-[220px]">
                {step.desc}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}