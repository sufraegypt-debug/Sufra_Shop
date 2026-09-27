import React from 'react';
import Link from 'next/link';
import Image from 'next/image';
import Wallet from '@/public/SufraWallet.svg';

export default function SufraWalletSection() {
  return (
    <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-12 font-sans overflow-hidden">
      {/* Outer Yellow Banner Container (overflow-visible allows money notes to break out top edge) */}
      <div className="relative bg-[#FFEB3B] rounded-2xl sm:rounded-3xl px-8 sm:px-12 lg:px-14 py-8 sm:py-10 flex flex-col gap-y-20 md:flex-row items-center justify-between gap-6 overflow-visible">

        {/* Left Side Content */}
        <div className="w-full md:w-3/5 lg:w-1/2 flex flex-col items-start z-10">
          <h2 className="text-3xl sm:text-4xl lg:text-[40px] font-bold text-black tracking-tight mb-3">
            Sufra Wallet
          </h2>

          <p className="text-black/90 font-regular text-xs sm:text-sm lg:text-base  leading-relaxed mb-6">
            Never worry about daily meal prep! Subscribe to customized weekly or monthly meal kit boxes tailored for families.
          </p>

          <Link
            href="/Plans"
            className="w-full bg-[#EC1C24] hover:bg-[#EC1C24] text-white font-bold text-lg py-3.5 px-6 rounded-full transition-all duration-200 transform hover:scale-[1.01] active:scale-[0.30]  text-center"
          >
            See Plans
          </Link>
        </div>

        {/* Right Side Wallet Graphic */}
        <div className="w-full md:w-2/5 lg:w-1/2 flex justify-center md:justify-end relative">
          {/*
            - Negative top margin (-mt-16 to -mt-24) shifts the cash notes above the card container
            - Fixed dimensions match the wallet aspect ratio from the original banner
          */}
          <div className="relative w-[320px] sm:w-[360px] lg:w-[300px] h-[260px] sm:h-[300px] lg:h-[340px] -mt-16 sm:-mt-20 lg:-mt-24 -mb-4 md:mr-4">
            <Image
              src={Wallet}
              alt="Red Sufra Wallet filled with cash notes"
              fill
              priority
              className="mt-8 object-contain object-left scale-y-130  scale-x-130"
            />
          </div>
        </div>

      </div>
    </section>
  );
}