import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import type { Locale } from '@/lib/i18n.shared';

interface StillHungryProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

export default function StillHungrySection({ locale = "en", dict }: StillHungryProps) {
  const isRtl = locale === "ar";
  const menuHref = isRtl ? "/ar/menu" : "/en/menu";

  const title = dict?.stillHungryTitle ?? (isRtl ? "لسه جعان؟" : "Still Hungry?");
  const cta = dict?.stillHungryCta ?? (isRtl ? "شوف المنيو" : "Start Cooking");

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12">
      <div className="relative bg-[#FFFDE3] rounded-3xl p-8 sm:p-14 lg:p-16 text-center overflow-hidden min-h-[280px] sm:min-h-[320px] flex flex-col items-center justify-center">
        <div className="sm:h-24 pointer-events-none">
          <div className="absolute inset-0 w-full h-full pointer-events-none opacity-80">
            <Image
              src="/partnerships/flfel pattern.svg"
              alt="Sufra Pattern"
              fill
              className="object-cover object-center"
              priority
            />
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center">
          <h2 className="text-3xl sm:text-5xl lg:text-[52px] font-black text-[#EC1C24] tracking-tight mb-6">
            {title}
          </h2>
          <Link
            href={menuHref}
            className="inline-block bg-[#EC1C24] hover:bg-[#d0161d] active:scale-95 text-white font-bold text-sm sm:text-base px-8 py-3 rounded-full transition-all duration-200 text-center"
          >
            {cta}
          </Link>
        </div>
      </div>
    </section>
  );
}