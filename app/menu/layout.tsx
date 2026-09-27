import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = constructMetadata({
  title: "Meal Kits Menu",
  description:
    "Browse Sufra's complete menu of authentic Egyptian meal kits. Pre-measured fresh ingredients and recipes for easy home cooking.",
  slug: "/menu",
});

export default function MenuLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
