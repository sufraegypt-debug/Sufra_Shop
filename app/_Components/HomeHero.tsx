import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import MockupBox from '@/public/MockupBox.svg';
import Group227 from '@/public/Group 227.svg';

export default function HomeHero() {
  return (
    <section className="w-full px-4 sm:px-6 py-6 md:py-10 max-w-7xl mx-auto">
      {/* Light yellow container with rounded corners */}
      <div className="bg-[#FEF9C3] rounded-3xl px-6 py-6 sm:px-10 md:px-12 md:py-0 cmin-h-[480px] flex flex-col md:flex-row items-center justify-between gap-8 relative overflow-hidden">

        {/* Left Side: Product Showcase Image Container */}
        <div className="w-full md:w-1/2 flex items-center justify-center relative min-h-75 sm:min-h-[380px]">
          <div className="relative w-full h-72 sm:h-96 flex items-center justify-center">
            <Image
              src={Group227}
              alt="Background graphic"
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 scale-85 sm:scale-100 md:scale-115 z-0 max-w-full pointer-events-none"
            />
            <Image
              src={MockupBox}
              alt="Sufra Bachamel Meal Kit with packaged ingredients"
              fill
              priority
              className="object-contain object-center scale-100 sm:scale-105 z-10"
            />
          </div>
        </div>

        {/* Right Side: Red Card Banner */}
        <div className="w-full md:w-1/2 flex justify-center md:justify-end">
          <div className="bg-[#EC1C24] text-white rounded-2xl p-8 sm:p-10 md:p-12 w-full max-w-[460px] flex flex-col items-center text-center justify-center shadow-lg">

            {/* Title */}
            <h1 className="text-2xl sm:text-3xl md:text-[34px] font-extrabold leading-tight tracking-tight mb-4 font-sans">
              Meet the affordable meal kit
            </h1>

            {/* Subtitle */}
            <p className="text-white/95 text-base sm:text-lg font-medium max-w-[320px] mb-8 leading-snug">
              fast, easy, tasty meals start at just 125 LE per person
            </p>

            {/* CTA Button */}
            <Link
              href="/menu"
              className="w-full bg-[#FFEB3B] hover:bg-[#f3df32] text-black font-bold text-lg py-3.5 px-6 rounded-full transition-all duration-200 transform hover:scale-[1.02] active:scale-[0.98] shadow-sm text-center"
            >
              Start Cooking
            </Link>

          </div>
        </div>

      </div>
    </section>
  );
}