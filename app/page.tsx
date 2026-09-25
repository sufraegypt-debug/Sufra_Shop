import React from 'react'
import HomeHero from './_Components/HomeHero'
import MenuSection from './_Components/MenuSection'
import BannerSection from './_Components/BannerSection'
import SufraWalletSection from './_Components/SufraWallwt'
import WeeklyPlanSection from './_Components/WeeklyPlanSection'
import NewsletterSection from './_Components/ListSection'

export const dynamic = "force-dynamic";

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
