import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Sticker from '@/public/Free_Round_Sticker_Mockup_3 1.svg'
import image from '@/public/ChatGPT Image Sep 16, 2026, 05_46_11 PM-Photoroom 2.svg'
import sufraicon from '@/public/sufra-logo-02 1.svg'
export default function BannerSection() {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 font-sans">
      {/* Outer Banner Card split into two halves */}
      <div className="relative  rounded-[28px] bg-[#FFFDE3] flex flex-col md:flex-row items-stretch shadow-sm min-h-[380px]">
        
        {/* Top-Left Arabic Circular Stamp Badge */}
        <div className="absolute -top-25 -left-10 md:-top-25 md:-left-10 w-50 h-36   transform -rotate-12">
          <Image src={Sticker} alt='اكلتك علي مزاجك' className='w-full'/>
        </div>

        {/* LEFT HALF: Content Area (Light Yellow Background with Pepper Watermarks) */}
        <div className="w-full md:w-1/2 p-8 sm:p-12 lg:p-14 flex flex-col justify-center relative z-10 pt-20 sm:pt-20 md:pt-14">
          
          {/* Subtle Background Pepper Watermark Shapes */}
          
      <Image src={sufraicon} alt='Sufra Icon' className="hidden md:inline md:absolute right-40 md:-right-10 md:-top-10 w-58 h-50  transform -rotate-90 pointer-events-none -mr-6"></Image>
      <Image src={sufraicon} alt='Sufra Icon' className="absolute -bottom-6 right-0 md:-right-25 w-38 h-30 md:-bottom-6 md:w-58 md:h-50   transform -rotate-5 pointer-events-none"></Image>

          {/* Title Header */}
          <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-black text-[#EC1C24] leading-[1.15] tracking-tight mb-4">
            Tap + Click <br />
            Dinner is Solved
          </h2>

          {/* Subtitle Description */}
          <p className="text-[#EC1C24] font-medium text-base sm:text-lg max-w-85 mb-8 leading-snug">
            Say goodbye to stressful meal planning and grocery shopping.
          </p>

          {/* Action Button */}
          <div>
            <Link
              href="/menu"
              className="inline-block bg-[#FFEB3B] hover:bg-[#f3df32] text-black font-extrabold text-base sm:text-lg px-8 py-3.5 rounded-full transition-all duration-200 shadow-sm hover:shadow-md active:scale-95 text-center"
            >
              Start Cooking
            </Link>
          </div>
        </div>

        {/* RIGHT HALF: Red Container with Dish Showcase Image */}
        <div className="w-full md:w-1/2 bg-[#EC1C24] relative flex items-center justify-center p-6 sm:p-10 min-h-[260px] md:min-h-full">
          {/* Dish Image Container */}
          <div className="relative w-full max-w-[420px] h-[220px] sm:h-70 md:h-[320px] flex items-center justify-center">
          
            <Image
              src={image}
              alt="Delicious Baked Bachamel Pasta Portion on a White Plate"
              fill
              priority
              className="object-contain object-center  transform -rotate-35 md:scale-105"
            />
          </div>
        </div>

      </div>
    </section>
  );
}