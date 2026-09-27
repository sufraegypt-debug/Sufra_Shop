import React from 'react'
import HomeHero from './_Components/HomeHero'
import MenuSection from './_Components/MenuSection'
import BannerSection from './_Components/BannerSection'
import SufraWalletSection from './_Components/SufraWallwt'
import WeeklyPlanSection from './_Components/WeeklyPlanSection'
import NewsletterSection from './_Components/ListSection'

import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";

export const dynamic = "force-dynamic";

export const metadata: Metadata = constructMetadata({
  title: "Sufra | Ready-to-Cook Meal Kits in Egypt",
  description:
    "Order fresh pre-measured ingredients and authentic Egyptian meal kits. Fast, easy, and delicious home cooking delivered directly to your door in Egypt.",
  slug: "/",
});

export default function page() {
  return (
    <main>
      <HomeHero />
      <MenuSection />
      <BannerSection />
      <SufraWalletSection />
      <WeeklyPlanSection />
      <NewsletterSection />
    </main>
  )
}
