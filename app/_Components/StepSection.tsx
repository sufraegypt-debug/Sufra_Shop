import React from 'react';
import Image from 'next/image';
import Box from '@/public/Box.svg'
import Labtop from '@/public/Labtop.svg'
import Person from '@/public/Person.svg'
interface Step {
  id: number;
  title: string;
  imageSrc: string;
  imageAlt: string;
}

const steps: Step[] = [
  {
    id: 1,
    title: 'You pick your Meal Kit And Customize It',
    imageSrc: Labtop, // Replace with your laptop/pepper illustration path
    imageAlt: 'Laptop with chili pepper icon',
  },
  {
    id: 2,
    title: 'We bring the ingredients in an insulated box',
    imageSrc: Box, // Replace with your red box illustration path
    imageAlt: 'Red insulated delivery box',
  },
  {
    id: 3,
    title: 'You cook and feel like a dinnertime wizard',
    imageSrc: Person, // Replace with your chef illustration path
    imageAlt: 'Person cooking with pan',
  },
];

export default function StepSection() {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 sm:py-16 text-center font-sans">
      {/* Main Title */}
      <h2 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold text-[#EC1C24] tracking-tight mb-12 sm:mb-16">
        As easy as ...
      </h2>

      {/* 3 Steps Grid Container */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 sm:gap-12 lg:gap-16 items-start max-w-5xl mx-auto">
        {steps.map((step) => (
          <div key={step.id} className="flex flex-col items-center text-center group">
            
            {/* Number Circle Badge */}
            <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full bg-[#FFEB3B] text-black font-extrabold text-lg sm:text-xl flex items-center justify-center shadow-sm mb-6">
              {step.id}
            </div>

            {/* Step Illustration Container */}
            <div className="relative w-36 h-36 sm:w-44 sm:h-44 mb-6 flex items-center justify-center">
              <Image
                src={step.imageSrc}
                alt={step.imageAlt}
                fill
                priority
                className="object-contain"
              />
            </div>

            {/* Step Description Text */}
            <p className="text-black font-bold text-sm sm:text-base leading-snug max-w-[220px]">
              {step.title}
            </p>

          </div>
        ))}
      </div>
    </section>
  );
}