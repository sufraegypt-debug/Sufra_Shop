'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import plans from '@/public/SufraWeekly.svg';

export default function WeeklyPlanSection() {
  const [selectedDay, setSelectedDay] = useState(1);
  const days = [1, 2, 3, 4, 5, 6, 7];

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 font-sans">
      {/* Outer Red Card Container */}
      <div className="relative bg-[#EC1C24] rounded-3xl px-6 sm:px-10 lg:px-12 pt-6 pb-6 md:pb-8 min-h-[340px] flex flex-col md:flex-row items-center md:items-end justify-between gap-6 ">

        {/* Left Side: Sufra Open Meal Box Image Container */}
        <div className="w-full md:w-1/2 flex justify-center md:justify-start relative self-center md:self-end">
          <div className="relative w-75 sm:w-95 lg:w-110 h-60 sm:h-75 lg:h-87.5 md:-mb-8 md:-ml-2">
            <Image
              src={plans}
              alt="Sufra Box filled with weekly meal ingredients"
              fill
              priority
              className="object-contain object-bottom-left drop-shadow-2xl scale-110 md:scale-125 origin-bottom-left"
            />
          </div>
        </div>

        {/* Right Side: Content & Interactive Controls */}
        <div className="w-full md:w-1/2 flex flex-col items-start text-white z-10 self-center">

          {/* Main Title */}
          <h2 className="text-3xl sm:text-4xl lg:text-[38px] font-bold tracking-tight leading-[1.1] mb-2">
            Subscirbe In weekly <br className="hidden sm:inline" />
            plan
          </h2>

          {/* Subtitle Description */}
          <p className="text-white/95 font-medium text-xs sm:text-sm max-w-[320px] leading-relaxed mb-5">
            Say goodbye to stressful meal planning and grocery shopping.
          </p>

          {/* Yellow CTA Button */}
          <Link
            href="/Plans"
            className="w-full bg-[#FFEB3B] hover:bg-[#f3df32] text-black font-bold text-lg py-3.5 px-6 rounded-full transition-all duration-200 transform hover:scale-[1.01] active:scale-[0.30]  text-center"
          >
            See Plans
          </Link>


          {/* Interactive Day Selection Badge Strip (1 - 7) */}


        </div>

      </div>
    </section>
  );
}