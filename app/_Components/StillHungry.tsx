import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import pepperImg from '@/public/SufraIcon2.svg'

export default function StillHungrySection() {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 font-sans">
      {/* Container with cream/light yellow background */}
      <div className="relative bg-[#FFFDE3] rounded-3xl p-8 sm:p-14 lg:p-16 text-center shadow-sm overflow-hidden min-h-[280px] sm:min-h-[320px] flex flex-col items-center justify-center">
        
        {/* Floating Pepper Pattern Images (Absolute Positioned) */}
        {/* Top Left Pepper */}
        <div className="absolute top-4 left-6 sm:left-12 w-16 sm:w-24 h-16 sm:h-24 pointer-events-none transform -rotate-12">
          <Image src={pepperImg} alt="" fill className="object-contain" />
        </div>

        {/* Bottom Left Pepper */}
        <div className="absolute bottom-4 left-4 sm:left-8 w-16 sm:w-20 h-16 sm:h-20  pointer-events-none transform rotate-45">
          <Image src={pepperImg} alt="" fill className="object-contain" />
        </div>

        {/* Bottom Center-Left Pepper */}
        <div className="absolute -bottom-2 left-1/3 w-16 sm:w-34 h-16 sm:h-24  pointer-events-none transform -rotate-45">
          <Image src={pepperImg} alt="" fill className="object-contain" />
        </div>

        {/* Top Right Pepper */}
        <div className="absolute top-2 right-1/3 w-16 sm:w-24 h-16 sm:h-24  pointer-events-none transform rotate-12">
          <Image src={pepperImg} alt="" fill className="object-contain" />
        </div>

        {/* Top Far Right Pepper */}
        <div className="absolute top-4 right-4 sm:right-8 w-16 sm:w-24 h-16 sm:h-24  pointer-events-none transform rotate-45">
          <Image src={pepperImg} alt="" fill className="object-contain" />
        </div>

        {/* Bottom Far Right Pepper */}
        <div className="absolute bottom-4 right-6 sm:right-12 w-16 sm:w-22 h-16 sm:h-22  pointer-events-none transform -rotate-12">
          <Image src={pepperImg} alt="" fill className="object-contain" />
        </div>

        {/* Main Content (Headline & CTA Button) */}
        <div className="relative z-10 flex flex-col items-center">
          <h2 className="text-3xl sm:text-5xl lg:text-[52px] font-black text-[#EC1C24] tracking-tight mb-6">
            Steal Hungry ?
          </h2>

          <Link
            href="/menu"
            className="inline-block bg-[#EC1C24] hover:bg-[#d0161d] active:scale-95 text-white font-extrabold text-sm sm:text-base px-8 py-3 rounded-full transition-all duration-200 shadow-md text-center"
          >
            Start Cooking
          </Link>
        </div>

      </div>
    </section>
  );
}