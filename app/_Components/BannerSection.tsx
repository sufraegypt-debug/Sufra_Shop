import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Sticker from '@/public/StickerMockup.svg';
import Meal from '@/public/Meal.svg';
import sufraicon from '@/public/sufraIcon.svg';
import type { Locale } from '@/lib/i18n.shared';

interface BannerSectionProps {
  locale?: Locale;
  dict?: Record<string, string>;
}

export default function BannerSection({ locale = "en", dict }: BannerSectionProps) {
  const isRtl = locale === "ar";
  const menuHref = isRtl ? "/ar/menu" : "/en/menu";

  const title = dict?.bannerTitle ?? (isRtl ? "اضغط وسوّي عشاءك" : "Tap + Click\nDinner is Solved");
  const subtitle = isRtl
    ? "كل مكونات الأكلة جاهزة وانت بس تسوّي"
    : "Say goodbye to stressful meal planning and grocery shopping.";
  const cta = dict?.heroCta ?? (isRtl ? "ابدأ الطبخ" : "Start Cooking");

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8">
      {/* Outer Banner Card */}
      <div className="relative rounded-[28px] bg-[#FFFDE3] flex flex-col md:flex-row items-stretch min-h-[380px]">

        {/* Sticker — anchored to reading-start corner */}
        <div className="absolute -top-10 start-0 sm:-top-16 md:-top-20 w-36 h-28 sm:w-44 sm:h-32 md:w-50 md:h-36 transform -rotate-12 z-20">
          <Image src={Sticker} alt="اكلتك علي مزاجك" className="w-full" />
        </div>

        {/* LEFT HALF: Content */}
        <div className="w-full md:w-1/2 p-8 sm:p-12 lg:p-14 flex flex-col justify-center relative z-10 pt-20 sm:pt-20 md:pt-14 overflow-hidden md:overflow-visible">
          <Image src={sufraicon} alt="Sufra Icon" className="hidden md:inline md:absolute end-0 md:-top-10 w-48 h-40 transform -rotate-90 pointer-events-none" />
          <Image src={sufraicon} alt="Sufra Icon" className="absolute -bottom-4 end-0 w-32 h-26 md:w-48 md:h-40 transform -rotate-5 pointer-events-none" />

          <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-black text-[#EC1C24] leading-[1.15] tracking-tight mb-4 whitespace-pre-line">
            {isRtl ? "مش محتاج تخطط ولا تنزل السوق" : title.split("\n").map((line, i) => (
              <React.Fragment key={i}>{line}{i === 0 && <br />}</React.Fragment>
            ))}
          </h2>
          <p className="text-[#EC1C24] font-medium text-base sm:text-lg max-w-85 mb-8 leading-snug">
            {subtitle}
          </p>
          <div>
            <Link
              href={menuHref}
              className="inline-block bg-[#FFEB3B] hover:bg-[#f3df32] text-black font-bold text-base sm:text-lg px-8 py-3.5 rounded-full transition-all duration-200 shadow-sm hover:shadow-md active:scale-95 text-center"
            >
              {cta}
            </Link>
          </div>
        </div>

        {/* RIGHT HALF: Meal image — not mirrored */}
        <div className="rounded-[28px] w-full md:w-1/2 bg-[#EC1C24] relative flex items-center justify-center p-6 sm:p-10 min-h-[260px] md:min-h-full">
          <div className="relative w-full max-w-[420px] h-[220px] sm:h-70 md:h-[320px] flex items-center justify-center">
            <Image
              src={Meal}
              alt={isRtl ? "طبق وجبة لذيذة" : "Delicious Baked Bachamel Pasta Portion on a White Plate"}
              fill
              priority
              className="object-contain object-center transform -rotate-35 md:scale-105"
            />
          </div>
        </div>
      </div>
    </section>
  );
}