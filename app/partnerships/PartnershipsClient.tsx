"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";

interface PartnershipType {
  id: string;
  key: string;
  name: string;
  description: string;
  displayOrder: number;
}

const FALLBACK_PARTNERSHIP_TYPES: PartnershipType[] = [
  {
    id: "1",
    key: "EMPLOYEE_PERKS",
    name: "Employee Perks (B2B)",
    description: "For companies that want to offer Sufra meal kits as an employee benefit.",
    displayOrder: 1,
  },
  {
    id: "2",
    key: "STUDENT_HOUSING_UNIVERSITIES",
    name: "Student Housing & Universities",
    description: "For universities, student housing, and educational communities.",
    displayOrder: 2,
  },
  {
    id: "3",
    key: "HOSPITALITY_HOTELS",
    name: "Hospitality & Hotels",
    description: "For hotels, serviced apartments, and accommodation providers.",
    displayOrder: 3,
  },
  {
    id: "4",
    key: "RETAIL_SUPERMARKETS",
    name: "Retail & Supermarkets",
    description: "For supermarkets, grocery retailers, and retail distribution.",
    displayOrder: 4,
  },
  {
    id: "5",
    key: "RESIDENTIAL_COMMUNITIES",
    name: "Residential Communities",
    description: "For compounds, residential communities, and property developers.",
    displayOrder: 5,
  },
  {
    id: "6",
    key: "CORPORATE_WORKPLACE",
    name: "Corporate & Workplace",
    description: "For offices, corporate communities, and business campuses.",
    displayOrder: 6,
  },
  {
    id: "7",
    key: "STRATEGIC_DISTRIBUTION",
    name: "Strategic & Distribution Partners",
    description: "For distribution, logistics, expansion, and ecosystem access.",
    displayOrder: 7,
  },
];

export default function PartnershipsClient() {
  const [types, setTypes] = useState<PartnershipType[]>(FALLBACK_PARTNERSHIP_TYPES);
  const [currentIndex, setCurrentIndex] = useState(0);

  // Fetch partnership types from dynamic API
  useEffect(() => {
    async function fetchTypes() {
      try {
        const res = await fetch("/api/v1/partnership-types");
        const json = await res.json();
        if (json.success && Array.isArray(json.data) && json.data.length > 0) {
          setTypes(json.data);
        }
      } catch (e) {
        console.error("Failed to load partnership types, using fallback:", e);
      }
    }
    fetchTypes();
  }, []);

  // Carousel Navigation
  const prevSlide = () => {
    setCurrentIndex((prev) => (prev === 0 ? Math.max(0, types.length - 3) : prev - 1));
  };

  const nextSlide = () => {
    setCurrentIndex((prev) => (prev >= types.length - 3 ? 0 : prev + 1));
  };

  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-2 pb-16">
      {/* 2. HERO SECTION */}
      <section className="w-full bg-[#FFEF43] rounded-b-[36px] sm:rounded-b-[48px] relative overflow-hidden flex flex-col items-center justify-center min-h-[280px] sm:min-h-[340px] md:min-h-[400px] shadow-xs mb-12 py-10 px-4">
        {/* Decorative SVG Pattern */}
        <div className="absolute inset-0 w-full h-full pointer-events-none opacity-80">
          <Image
            src="/partnerships/flfel pattern.svg"
            alt="Sufra Partnerships Pattern"
            fill
            className="object-cover object-center"
            priority
          />
        </div>

        {/* Hero Content */}
        <div className="relative z-10 text-center max-w-xl mx-auto">
          <h1 className="text-4xl sm:text-5xl md:text-6xl font-semibold text-[#ED1C24] tracking-tight leading-tight mb-6">
            Sufra
            <br />
            Partnerships
          </h1>

          <Link
            href="/partnerships/apply"
            className="inline-block bg-[#ED1C24] hover:bg-[#d0161d] text-white font-semibold text-sm sm:text-base px-10 py-3 rounded-full shadow-md transition-all transform hover:scale-103 active:scale-97 cursor-pointer"
          >
            Get Started
          </Link>
        </div>
      </section>

      {/* 3. PARTNERSHIP TYPES SECTION */}
      <section className="mb-16 text-center">
        <h2 className="text-2xl sm:text-3xl font-semibold text-[#ED1C24] tracking-tight mb-3">
          Whats The Right Partnership For You ?
        </h2>
        <p className="text-sm text-gray-500 max-w-2xl mx-auto mb-10 font-medium leading-relaxed px-4">
          Whether you represent a corporation, university, compound, or retail store, Sufra offers tailored partnership packages built for your growth.
        </p>

        {/* Carousel Wrapper */}
        <div className="relative flex items-center justify-center max-w-5xl mx-auto px-2 sm:px-12 mb-8">
          <button
            onClick={prevSlide}
            aria-label="Previous partnership card"
            className="absolute left-0 z-20 w-10 h-10 rounded-full border border-gray-300 bg-white text-gray-700 flex items-center justify-center shadow-sm hover:bg-gray-100 hover:text-black transition-colors cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>

          <div className="w-full overflow-hidden">
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 transition-transform duration-300 ease-in-out">
              {types.slice(currentIndex, currentIndex + 3).map((item) => (
                <div
                  key={item.id}
                  className="bg-[#FFEF43] rounded-2xl p-6 text-left flex flex-col justify-between min-h-[260px] shadow-xs border border-yellow-300/60 transform hover:scale-102 transition-transform duration-200"
                >
                  <div>
                    <h3 className="text-xl font-semibold text-[#ED1C24] mb-3 leading-snug">
                      {item.name}
                    </h3>
                    <p className="text-xs sm:text-sm text-gray-800 font-medium leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  <div className="pt-4 border-t border-yellow-400/40">
                    <span className="text-[11px] font-semibold text-[#ED1C24] uppercase tracking-wider">
                      Sufra Partner Program
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <button
            onClick={nextSlide}
            aria-label="Next partnership card"
            className="absolute right-0 z-20 w-10 h-10 rounded-full border border-gray-300 bg-white text-gray-700 flex items-center justify-center shadow-sm hover:bg-gray-100 hover:text-black transition-colors cursor-pointer"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 5l7 7-7 7" />
            </svg>
          </button>
        </div>

        <Link
          href="/partnerships/apply"
          className="inline-block bg-[#ED1C24] hover:bg-[#d0161d] text-white font-semibold text-sm sm:text-base px-10 py-3 rounded-full shadow-md transition-all transform hover:scale-103 active:scale-97 cursor-pointer"
        >
          Get Started
        </Link>
      </section>

      {/* 4. HOW IT WORKS SECTION */}
      <section className="mb-20 text-center">
        <h2 className="text-2xl sm:text-3xl font-semibold text-[#ED1C24] tracking-tight mb-12">
          How It Works ?
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl mx-auto px-4">
          <div className="flex flex-col items-center text-center">
            <span className="text-3xl font-semibold text-[#ED1C24] mb-2 tracking-tight">STEP 1</span>
            <h3 className="text-lg font-bold text-[#ED1C24] mb-2">You Apply</h3>
            <p className="text-xs sm:text-sm text-gray-600 font-medium leading-relaxed max-w-xs">
              Fill out our quick partnership inquiry form with basic details about your organization or business model.
            </p>
          </div>

          <div className="flex flex-col items-center text-center">
            <span className="text-3xl font-semibold text-[#ED1C24] mb-2 tracking-tight">STEP 2</span>
            <h3 className="text-lg font-bold text-[#ED1C24] mb-2">We Review</h3>
            <p className="text-xs sm:text-sm text-gray-600 font-medium leading-relaxed max-w-xs">
              Our partnership team reviews your request within 48 hours to tailor the ideal Sufra distribution package.
            </p>
          </div>

          <div className="flex flex-col items-center text-center">
            <span className="text-3xl font-semibold text-[#ED1C24] mb-2 tracking-tight">STEP 3</span>
            <h3 className="text-lg font-bold text-[#ED1C24] mb-2">Launch</h3>
            <p className="text-xs sm:text-sm text-gray-600 font-medium leading-relaxed max-w-xs">
              Activate your partnership, rollout Sufra meal kits, and start delivering authentic food experiences.
            </p>
          </div>
        </div>
      </section>

      {/* 5. BOTTOM CTA IMAGE SECTION */}
      <section className="relative w-full rounded-2xl overflow-hidden min-h-[220px] sm:min-h-[280px] md:min-h-[320px] flex items-center justify-center text-center shadow-sm">
        <Image
          src="/partnerships/Rectangle 166.png"
          alt="Become a Sufra Partner Today"
          fill
          className="object-cover object-center"
          priority
        />
        <div className="absolute inset-0 bg-black/45 z-10" />

        <div className="relative z-20 px-4 py-8 max-w-2xl mx-auto flex flex-col items-center">
          <h2 className="text-3xl sm:text-4xl md:text-5xl font-semibold text-white tracking-tight leading-tight mb-6 drop-shadow-md">
            BECOME A SUFRA
            <br />
            PARTNER TODAY
          </h2>

          <Link
            href="/partnerships/apply"
            className="inline-block bg-[#ED1C24] hover:bg-[#d0161d] text-white font-semibold text-sm sm:text-base px-10 py-3 rounded-full shadow-lg transition-all transform hover:scale-103 active:scale-97 cursor-pointer"
          >
            Get Started
          </Link>
        </div>
      </section>
    </main>
  );
}
