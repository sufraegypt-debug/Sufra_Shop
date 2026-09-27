import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import pepperImg from '@/public/SufraIcon2.svg'

export default function StillHungrySection() {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 font-sans">
      {/* Container with cream/light yellow background */}
      <div className="relative bg-[#FFFDE3] rounded-3xl p-8 sm:p-14 lg:p-16 text-center overflow-hidden min-h-[280px] sm:min-h-[320px] flex flex-col items-center justify-center">

        {/* Floating Pepper Pattern Images (Absolute Positioned) */}
        {/* Top Left Pepper */}
        <div className="sm:h-24 pointer-events-none ">
          <div className="absolute inset-0 w-full h-full pointer-events-none opacity-80">
            <Image
              src="/partnerships/flfel pattern.svg"
              alt="Sufra Partnerships Pattern"
              fill
              className="object-cover object-center"
              priority
            />
          </div>
        </div>

        {/* Main Content (Headline & CTA Button) */}
        <div className="relative z-10 flex flex-col items-center">
          <h2 className="text-3xl sm:text-5xl lg:text-[52px] font-black text-[#EC1C24] tracking-tight mb-6">
            Steal Hungry ?
          </h2>

          <Link
            href="/menu"
            className="inline-block bg-[#EC1C24] hover:bg-[#d0161d] active:scale-95 text-white font-bold text-sm sm:text-base px-8 py-3 rounded-full transition-all duration-200 text-center"
          >
            Start Cooking
          </Link>
        </div>

      </div>
    </section>
  );
}