import React from "react";
import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import FounderDetailView from "@/app/_Components/FounderDetailView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = constructMetadata({
  title: "Founder Details | Sufra Meal Kits",
  description:
    "Learn more about Sufra's leadership and vision for fresh, authentic Egyptian home cooking.",
  slug: "/founders",
});

export default async function FounderDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  return <FounderDetailView founderId={id} />;
}
