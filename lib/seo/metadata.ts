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
  /** "en" | "ar" — drives og:locale and hreflang generation */
  locale?: "en" | "ar";
  /** Explicit hreflang alternate URLs — if not provided, derived from slug */
  alternates?: { en?: string; ar?: string };
}

export function constructMetadata({
  title,
  description = DEFAULT_DESCRIPTION,
  slug = "",
  image = `${SITE_URL}/sufraLogoRed.svg`,
  noIndex = false,
  type = "website",
  locale = "en",
  alternates: altUrls,
}: MetadataOptions = {}): Metadata {
  const url = `${SITE_URL}${slug ? (slug.startsWith("/") ? slug : `/${slug}`) : ""}`;
  const fullTitle = title ? `${title}` : DEFAULT_TITLE;
  const ogLocale = locale === "ar" ? "ar_EG" : "en_EG";

  // Build hreflang alternates
  const hreflangAlternates: Record<string, string> = {};
  if (altUrls?.en) {
    hreflangAlternates["en"] = altUrls.en;
  }
  if (altUrls?.ar) {
    hreflangAlternates["ar"] = altUrls.ar;
  }

  // Auto-derive counterpart URL from slug when no explicit alternates given
  if (!altUrls?.en && !altUrls?.ar && slug) {
    let cleanSlug = slug;
    if (cleanSlug === "/ar" || cleanSlug === "/en") {
      cleanSlug = "/";
    } else if (cleanSlug.startsWith("/ar/") || cleanSlug.startsWith("/en/")) {
      cleanSlug = cleanSlug.slice(3);
    }
    hreflangAlternates["en"] = `${SITE_URL}/en${cleanSlug === "/" ? "" : cleanSlug}`;
    hreflangAlternates["ar"] = `${SITE_URL}/ar${cleanSlug === "/" ? "" : cleanSlug}`;
    hreflangAlternates["x-default"] = `${SITE_URL}/en${cleanSlug === "/" ? "" : cleanSlug}`;
  }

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
      ...(Object.keys(hreflangAlternates).length > 0
        ? { languages: hreflangAlternates as Record<string, string> }
        : {}),
    },
    openGraph: {
      title: fullTitle,
      description,
      url,
      siteName: SITE_NAME,
      locale: ogLocale,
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
