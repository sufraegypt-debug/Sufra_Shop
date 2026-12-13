import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Wallet from '@/public/SufraWallet.svg';
import type { Locale } from '@/lib/i18n.shared';

interface SufraWalletSectionProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

export default function SufraWalletSection({ locale = "en", dict }: SufraWalletSectionProps) {
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";

  const title    = dict?.walletTitle    ?? (isRtl ? "محفظة سفرة" : "Sufra Wallet");
  const subtitle = dict?.walletSubtitle ?? (isRtl
    ? "متقلقش من تحضير وجباتك يومياً! اشترك في بوكسات الوجبات الأسبوعية أو الشهرية المخصصة للعائلات."
    : "Never worry about daily meal prep! Subscribe to customized weekly or monthly meal kit boxes tailored for families.");
  const cta      = isRtl ? "شوف الخطط" : "See Plans";

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 overflow-hidden">
      <div className="relative bg-[#FFEB3B] rounded-2xl sm:rounded-3xl px-8 sm:px-12 lg:px-14 py-8 sm:py-10 flex flex-col gap-y-20 md:flex-row items-center justify-between gap-6 overflow-visible">

        {/* Content — first child: left in LTR, right in RTL via dir=rtl */}
        <div className="w-full md:w-3/5 lg:w-1/2 flex flex-col items-start z-10">
          <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-bold text-black tracking-tight mb-3">
            {title}
          </h2>
          <p className="text-black/90 font-regular text-xs sm:text-sm lg:text-base leading-relaxed mb-6 max-w-sm">
            {subtitle}
          </p>
          <Link
            href={`${prefix}/wallet`}
            className="w-full bg-[#EC1C24] hover:bg-[#d0161d] text-white font-bold text-lg py-3.5 px-6 rounded-full transition-all duration-200 transform hover:scale-[1.01] active:scale-[0.98] text-center"
          >
            {cta}
          </Link>
        </div>

        {/* Wallet graphic — second child: right in LTR, left in RTL */}
        <div className="w-full md:w-2/5 lg:w-1/2 flex justify-center md:justify-end relative">
          <div className="relative w-[320px] sm:w-[360px] lg:w-[300px] h-[260px] sm:h-[300px] lg:h-[340px] -mt-16 sm:-mt-20 lg:-mt-24 -mb-4">
            <Image
              src={Wallet}
              alt={isRtl ? "محفظة سفرة مليانة فلوس" : "Red Sufra Wallet filled with cash notes"}
              fill
              priority
              className="mt-8 object-contain object-left scale-y-130 scale-x-130"
            />
          </div>
        </div>
      </div>
    </section>
  );
}