import type { Metadata } from "next";

export const SITE_URL = process.env.NEXT_PUBLIC_APP_URL || "https://sufra.site";
export const SITE_NAME = "Sufra";
export const DEFAULT_TITLE = "Sufra | Ready-to-Cook Meal Kits in Egypt";
export const DEFAULT_DESCRIPTION =
  "Sufra delivers fresh, pre-portioned ingredients and authentic recipes directly to your door in Egypt. Fast, easy, and delicious home-cooked meals starting at 125 EGP.";

export interface MetadataOptions {
  title?: string;
  description?: string;
  slug?: string;
  image?: string;
  noIndex?: boolean;
  type?: "website" | "article";
  publishedTime?: string;
}

export function constructMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  slug = "",
  image = `${SITE_URL}/sufraLogoRed.svg`,
  noIndex = false,
  type = "website",
}: MetadataOptions = {}): Metadata {
  const url = `${SITE_URL}${slug ? (slug.startsWith("/") ? slug : `/${slug}`) : ""}`;
  const fullTitle = title ? `${title} | ${SITE_NAME}` : DEFAULT_TITLE;

  return {
    title: fullTitle,
    description,
    metadataBase: new URL(SITE_URL),
    icons: {
      icon: [
        { url: "/logoo.svg", type: "image/svg+xml" },
        { url: "/logoo.png", type: "image/png" },
      ],
      shortcut: "/logoo.svg",
      apple: "/logoo.png",
    },
    alternates: {
      canonical: url,
    },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: "en_EG",
      type,
      images: [
        {
          url: image,
          width: 1200,
          height: 630,
          alt: title || SITE_NAME,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: fullTitle,
      description,
      images: [image],
      creator: "@SufraEgypt",
    },
    robots: noIndex
      ? {
          index: false,
          follow: true,
          nocache: true,
        }
      : {
          index: true,
          follow: true,
          googleBot: {
            index: true,
            follow: true,
            "max-video-preview": -1,
            "max-image-preview": "large",
            "max-snippet": -1,
          },
        },
  };
}
