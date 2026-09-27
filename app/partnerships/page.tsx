import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import PartnershipsClient from "./PartnershipsClient";

export const dynamic = "force-dynamic";

export const metadata: Metadata = constructMetadata({
  title: "Partnerships & B2B Solutions",
  description:
    "Partner with Sufra for corporate meal kit subscriptions, brand collaborations, and sustainable food supply chain partnerships in Egypt.",
  slug: "/partnerships",
});

export default function PartnershipsPage() {
  return <PartnershipsClient />;
}
