import React from 'react'
import { Metadata } from 'next'
import { constructMetadata } from '@/lib/seo/metadata'
import { getFAQSchema, getBreadcrumbSchema } from '@/lib/seo/schema'
import StepSection from '../_Components/StepSection'
import FAQSection from '../_Components/FAQSection'
import StillHungrySection from '../_Components/StillHungry'

export const dynamic = "force-dynamic";

export const metadata: Metadata = constructMetadata({
  title: "How It Works | Sufra Meal Kits",
  description:
    "Learn how Sufra works: choose your favourite Egyptian meal kit recipes, receive fresh pre-measured ingredients, and cook delicious home meals in under 30 minutes.",
  slug: "/how-it-works",
});

export default function HowItWorksPage() {
  const faqSchema = getFAQSchema([
    {
      question: "What is a meal kit?",
      answer:
        "A meal kit provides pre-portioned ingredients and step-by-step recipes delivered right to your door, making home cooking easy and hassle-free.",
    },
    {
      question: "How long will my ingredients stay fresh?",
      answer:
        "Our ingredients are packed in insulated boxes with ice packs to stay fresh for up to 48 hours after delivery. Produce and meats typically last 5–7 days when refrigerated properly.",
    },
    {
      question: "How can I select and edit my recipes?",
      answer:
        "You can log in to your account weekly to browse our upcoming menu, swap recipes, change portion sizes, or skip a week whenever needed.",
    },
    {
      question: "How does payment work?",
      answer:
        "We operate on a flexible subscription basis. Your card will be billed weekly prior to shipment, and you can pause or cancel anytime.",
    },
  ]);

  const breadcrumbSchema = getBreadcrumbSchema([
    { name: "Home", url: "/" },
    { name: "How It Works", url: "/how-it-works" },
  ]);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
      />
      <StepSection />
      <FAQSection />
      <StillHungrySection />
    </>
  );
}
