'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import Image from 'next/image';
import plans from '@/public/ChatGPT Image Sep 18, 2026, 01_50_43 PM-Photoroom 1.svg';

export default function WeeklyPlanSection() {
  const [selectedDay, setSelectedDay] = useState(1);
  const days = [1, 2, 3, 4, 5, 6, 7];

  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 font-sans">
      {/* Outer Red Card Container */}
      <div className="relative bg-[#EC1C24] rounded-3xl px-6 sm:px-10 lg:px-12 pt-6 pb-6 md:pb-8 min-h-[340px] flex flex-col md:flex-row items-center md:items-end justify-between gap-6 shadow-md">
        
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
          <h2 className="text-3xl sm:text-4xl lg:text-[38px] font-extrabold tracking-tight leading-[1.1] mb-2">
            Subscirbe In weekly <br className="hidden sm:inline" />
            plan
          </h2>

          {/* Subtitle Description */}
          <p className="text-white/95 font-medium text-xs sm:text-sm max-w-[320px] leading-relaxed mb-5">
            Say goodbye to stressful meal planning and grocery shopping.
          </p>

          {/* Yellow CTA Button */}
          <Link
            href="/plans"
            className="w-full inline-block bg-[#FFEB3B] hover:bg-[#f3df32] active:scale-95 text-black font-extrabold text-xs sm:text-sm md:px-40 py-2.5 rounded-full transition-all duration-200 shadow-sm text-center mb-6"
          >
            See Plans
          </Link>

          {/* Interactive Day Selection Badge Strip (1 - 7) */}
          <div className="bg-white rounded-xl p-1.5 flex items-center space-x-2.5 shadow-lg w-full">
            {days.map((day) => (
              <button
                key={day}
                type="button"
                onClick={() => setSelectedDay(day)}
                className={`w-full h-7 sm:w-full sm:h-8 rounded-lg font-black text-xs sm:text-sm flex items-center justify-center transition-all duration-150 ${
                  selectedDay === day
                    ? 'bg-[#FFEB3B] text-black shadow-inner scale-105'
                    : 'bg-[#EC1C24] text-white hover:bg-[#d0161d]'
                }`}
              >
                {day}
              </button>
            ))}
          </div>

        </div>

      </div>
    </section>
  );
}