"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Founder } from "@/lib/modules/founders/founderService";

interface FounderDetailViewProps {
  founderId?: string;
  locale?: "en" | "ar";
  dict?: Record<string, string>;
  initialFounder?: Founder | null;
}

export default function FounderDetailView({
  founderId,
  locale = "en",
  dict,
  initialFounder,
}: FounderDetailViewProps) {
  const [founder, setFounder] = useState<Founder | null>(initialFounder ?? null);
  const [loading, setLoading] = useState<boolean>(initialFounder === undefined);
  const [error, setError] = useState<string | null>(null);
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";

  useEffect(() => {
    if (initialFounder !== undefined) return;
    async function fetchFounderData() {
      setLoading(true);
      setError(null);
      try {
        const endpoint = founderId
          ? `/api/v1/founders/${founderId}`
          : `/api/v1/founders`;

        const res = await fetch(endpoint);

        if (res.status === 404) {
          setError("Founder profile not found.");
          setLoading(false);
          return;
        }

        if (!res.ok) {
          throw new Error(`Failed to load founder data (Status: ${res.status})`);
        }

        const json = await res.json();

        if (json.success && json.data) {
          if (Array.isArray(json.data)) {
            setFounder(json.data[0] || null);
          } else {
            setFounder(json.data);
          }
        } else {
          setError(json.message || "Failed to load founder details.");
        }
      } catch (err: any) {
        console.error("Error fetching founder profile:", err);
        setError(err.message || "An unexpected error occurred.");
      } finally {
        setLoading(false);
      }
    }

    fetchFounderData();
  }, [founderId, initialFounder]);

  return (
    <main className="min-h-screen bg-white font-sans text-gray-900 flex flex-col justify-between">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 sm:py-16 md:py-20 flex-1 flex items-center justify-center">
        {loading ? (
          /* Skeleton Loader (Preserves exact layout & asymmetric red box) */
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-14 lg:gap-20 items-center">
            {/* Left Column: Asymmetric Red Card Skeleton */}
            <div className="flex justify-center w-full">
              <div className="relative w-full max-w-[460px] aspect-[498/620] bg-red-100/60 rounded-t-none rounded-b-[32px] sm:rounded-b-[40px] animate-pulse overflow-hidden flex items-end justify-center">
                <div className="w-3/4 h-3/4 bg-gray-200/80 rounded-t-full animate-pulse" />
              </div>
            </div>

            {/* Right Column: Bio & Content Skeleton */}
            <div className="flex flex-col justify-center space-y-4 max-w-xl">
              <div className="h-10 w-56 bg-gray-200 rounded-lg animate-pulse" />
              <div className="h-6 w-24 bg-gray-200 rounded-md animate-pulse mb-4" />
              <div className="space-y-2.5 pt-2">
                <div className="h-4 w-full bg-gray-200 rounded animate-pulse" />
                <div className="h-4 w-[95%] bg-gray-200 rounded animate-pulse" />
                <div className="h-4 w-[98%] bg-gray-200 rounded animate-pulse" />
                <div className="h-4 w-[90%] bg-gray-200 rounded animate-pulse" />
                <div className="h-4 w-[85%] bg-gray-200 rounded animate-pulse" />
                <div className="h-4 w-[60%] bg-gray-200 rounded animate-pulse" />
              </div>

              {/* Social Link Skeletons */}
              <div className="flex items-center space-x-3 pt-6">
                <div className="w-11 h-11 bg-gray-200 rounded-xl animate-pulse" />
                <div className="w-11 h-11 bg-gray-200 rounded-xl animate-pulse" />
                <div className="w-11 h-11 bg-gray-200 rounded-xl animate-pulse" />
              </div>
            </div>
          </div>
        ) : error || !founder ? (
          /* Error / 404 State */
          <div className="text-center py-16 px-6 bg-gray-50 rounded-3xl border border-gray-100 max-w-lg mx-auto my-12">
            <div className="w-16 h-16 bg-red-100 text-[#ED1C24] rounded-full flex items-center justify-center mx-auto mb-4 text-2xl font-bold">
              !
            </div>
            <h2 className="text-2xl font-bold text-gray-900 mb-2">
              {isRtl ? "ما لقيناش الملف ده" : "Founder Profile Not Found"}
            </h2>
            <p className="text-gray-600 mb-6 text-sm">
              {error || (isRtl ? "ما قدرناش نجيب تفاصيل المؤسس." : "We couldn't find the requested founder details.")}
            </p>
            <Link
              href={`${prefix}/`}
              className="inline-flex items-center justify-center bg-[#ED1C24] text-white px-6 py-2.5 rounded-full font-medium text-sm hover:bg-[#c9151c] transition-colors"
            >
              {isRtl ? "الرئيسية" : "Back to Home"}
            </Link>
          </div>
        ) : (
          /* Main Founder Details Hero Layout */
          <div className="w-full grid grid-cols-1 md:grid-cols-2 gap-10 md:gap-14 lg:gap-20 items-center">
            {/* Left Column: Founder Photo Card with Asymmetric Red Box */}
            <div className="flex justify-center w-full">
              <div className="relative w-full max-w-[460px] group">
                {/* 
                  Visual Source of Truth: public/founder/Group 231.svg 
                  Or dynamic photo overlaying asymmetric red card container.
                */}
                {founder.imageUrl === "/founder/Group 231.svg" ? (
                  <div className="relative w-full aspect-[498/620] overflow-visible">
                    <Image
                      src={founder.imageUrl}
                      alt={`${founder.name} - ${founder.title}`}
                      width={498}
                      height={620}
                      priority
                      className="w-full h-auto object-contain drop-shadow-sm transition-transform duration-300 hover:scale-[1.01]"
                    />
                  </div>
                ) : (
                  /* Asymmetric Red Background Container for Custom Image URLs */
                  <div className="relative w-full aspect-[498/620] bg-[#ED1C24] rounded-t-none rounded-b-[32px] sm:rounded-b-[40px] overflow-hidden flex items-end justify-center shadow-xs">
                    <Image
                      src={founder.imageUrl}
                      alt={`${founder.name} - ${founder.title}`}
                      fill
                      priority
                      className="object-cover object-center"
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Right Column: Founder Details & Bio */}
            <div className="flex flex-col justify-center text-start">
              {/* Name */}
              <h1 dir="auto" className="text-3xl sm:text-4xl lg:text-[44px] font-extrabold text-gray-900 leading-tight tracking-tight mb-2">
                {founder.name}
              </h1>

              {/* Title / Role */}
              <p dir="auto" className="text-xl sm:text-2xl font-medium text-gray-700 mb-6">
                {founder.title}
              </p>

              {/* Bio Text */}
              <p dir="auto" className="text-gray-700 text-base sm:text-lg leading-relaxed font-normal mb-8 max-w-xl">
                {founder.bio}
              </p>

              {/* Social Links Row */}
              <div className="flex items-center gap-3.5">
                {/* Facebook Link */}
                {founder.socialLinks.facebook && (
                  <a
                    href={founder.socialLinks.facebook}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${founder.name}'s Facebook`}
                    className="w-11 h-11 sm:w-12 sm:h-12 bg-[#F4F5F7] hover:bg-gray-200/80 border border-gray-200/70 rounded-xl flex items-center justify-center transition-all duration-150 shadow-2xs hover:scale-105"
                  >
                    <Image
                      src="/akar-icons_facebook-fill.svg"
                      alt="Facebook"
                      width={22}
                      height={22}
                      className="object-contain"
                    />
                  </a>
                )}

                {/* Gmail / Email Link */}
                {founder.socialLinks.email && (
                  <a
                    href={founder.socialLinks.email.startsWith("mailto:") ? founder.socialLinks.email : `mailto:${founder.socialLinks.email}`}
                    aria-label={`Email ${founder.name}`}
                    className="w-11 h-11 sm:w-12 sm:h-12 bg-[#F4F5F7] hover:bg-gray-200/80 border border-gray-200/70 rounded-xl flex items-center justify-center transition-all duration-150 shadow-2xs hover:scale-105"
                  >
                    <Image
                      src="/founder/logos_google-gmail.svg"
                      alt="Gmail"
                      width={22}
                      height={22}
                      className="object-contain"
                    />
                  </a>
                )}

                {/* LinkedIn Link */}
                {founder.socialLinks.linkedin && (
                  <a
                    href={founder.socialLinks.linkedin}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`${founder.name}'s LinkedIn`}
                    className="w-11 h-11 sm:w-12 sm:h-12 bg-[#F4F5F7] hover:bg-gray-200/80 border border-gray-200/70 rounded-xl flex items-center justify-center transition-all duration-150 shadow-2xs hover:scale-105"
                  >
                    <Image
                      src="/devicon_linkedin.svg"
                      alt="LinkedIn"
                      width={22}
                      height={22}
                      className="object-contain"
                    />
                  </a>
                )}
              </div>
            </div>
          </div>
        )}
      </div>
    </main>
  );
}
