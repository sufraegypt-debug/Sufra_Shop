import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import MockupBox from '@/public/MockupBox.svg';
import Group228 from '@/public/Group 228.svg';
import type { Locale } from '@/lib/i18n.shared';

interface HomeHeroProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

export default function HomeHero({ locale = "en", dict }: HomeHeroProps) {
  const isRtl = locale === "ar";
  const menuHref = isRtl ? "/ar/menu" : "/en/menu";

  const title    = dict?.heroTitle    ?? "Meet the affordable meal kit";
  const subtitle = dict?.heroSubtitle ?? "fast, easy, tasty meals start at just 125 LE per person";
  const cta      = dict?.heroCta      ?? "Start Cooking";

  return (
    <section className="w-full px-4 sm:px-6 py-6 md:py-10 max-w-7xl mx-auto">
      <div className="bg-[#FEF9C3] rounded-3xl px-6 py-6 sm:px-10 md:px-12 md:py-0 min-h-[480px] flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden">

        {/* Text card — first child: start edge in LTR = left, start edge in RTL = right */}
        <div className="w-full md:w-1/2 flex justify-center md:justify-start">
          <div className="bg-[#EC1C24] text-white rounded-2xl p-8 sm:p-10 md:p-12 w-full max-w-[460px] flex flex-col items-center text-center justify-center shadow-lg">
            <h1 className="text-2xl sm:text-3xl md:text-[34px] font-extrabold leading-tight tracking-tight mb-4">
              {title}
            </h1>
            <p className="text-white/95 text-base sm:text-lg font-medium max-w-[320px] mb-8 leading-snug">
              {subtitle}
            </p>
            <Link
              href={menuHref}
              className="w-full bg-[#FFEB3B] hover:bg-[#f3df32] text-black font-bold text-lg py-3.5 px-6 rounded-full transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] shadow-sm text-center"
            >
              {cta}
            </Link>
          </div>
        </div>

        {/* Image side — second child: right in LTR, left in RTL */}
        <div className="w-full md:w-1/2 flex items-center justify-center relative min-h-75 sm:min-h-[380px]">
          <div className="relative w-full h-72 sm:h-96 flex items-center justify-center">
            <Image
              src={Group228}
              alt={isRtl ? "صورة توضيحية" : "Background graphic"}
              className="absolute inset-0 m-auto scale-85 sm:scale-100 md:scale-115 z-0 max-w-full pointer-events-none"
            />
          </div>
        </div>

      </div>
    </section>
  );
}