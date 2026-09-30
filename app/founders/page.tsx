import React from "react";
import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import FounderDetailView from "../_Components/FounderDetailView";

export const dynamic = "force-dynamic";

export const metadata: Metadata = constructMetadata({
  title: "Founders | Sufra Meal Kits",
  description:
    "Meet the founders behind Sufra - bringing authentic, ready-to-cook Egyptian meal kits directly to your doorstep.",
  slug: "/founders",
});

export default function FoundersPage() {
  return <FounderDetailView />;
}
