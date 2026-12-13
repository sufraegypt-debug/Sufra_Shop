import { SITE_URL, SITE_NAME } from "./metadata";
import type { Locale } from "@/lib/i18n.shared";

export interface SchemaProductInput {
  name: string;
  description?: string;
  slug: string;
  imageUrl?: string;
  basePrice: number;
  discountedPrice: number;
  currency?: string;
  inStock?: boolean;
  categoryName?: string;
  ingredients?: Array<{ name: string; quantity?: number; unit?: string }>;
  steps?: string[];
  prepTimeMinutes?: number;
  servingsDefault?: number;
  recipeVideoUrl?: string;
}

export function normalizePublicCategoryName(categoryName?: string | null): string {
  const cleaned = (categoryName || "").trim();
  if (!cleaned || /^e2e/i.test(cleaned) || cleaned.toLowerCase() === "test") {
    return "Meal Kits";
  }
  return cleaned;
}

/**
 * 1. Organization Schema (Brand entity)
 * Note: Uses 512x512 raster PNG logo (never SVG).
 * TODO: Add verified legal registration / hotline telephone once published.
 */
export function getOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Sufra",
    alternateName: "سفرة",
    url: SITE_URL,
    logo: {
      "@type": "ImageObject",
      url: `${SITE_URL}/icon-512.png`,
      width: 512,
      height: 512,
    },
    description:
      "Sufra delivers ready-to-cook Egyptian meal kits with pre-measured fresh ingredients and step-by-step recipes in Egypt.",
    areaServed: {
      "@type": "Country",
      name: "Egypt",
    },
    contactPoint: {
      "@type": "ContactPoint",
      contactType: "customer support",
      email: "support@sufra.site",
      availableLanguage: ["Arabic", "English"],
    },
    sameAs: [
      "https://www.facebook.com/profile.php?id=61578422709216",
      "https://www.instagram.com/sufra_egy?igsh=MWFvMTViYW9tbW9haQ==",
      "https://www.linkedin.com/company/sufra-egypt/",
    ],
  };
}

/**
 * 2. LocalBusiness / FoodEstablishment Schema (Alexandria operating area)
 * TODO: Add verified openingHoursSpecification when confirmed.
 */
export function getLocalBusinessSchema(locale: Locale = "en") {
  return {
    "@context": "https://schema.org",
    "@type": "FoodEstablishment",
    "@id": `${SITE_URL}/#localbusiness`,
    name: locale === "ar" ? "سفرة — بوكسات طبخ جاهزة" : "Sufra Ready-to-Cook Meal Kits",
    url: `${SITE_URL}/${locale}`,
    image: `${SITE_URL}/icon-512.png`,
    email: "support@sufra.site",
    telephone: "+20 155 617 6733",
    address: {
      "@type": "PostalAddress",
      streetAddress: "17 Ibn Abi Sarha Street, El Qabbari, Mina El Basal",
      addressLocality: "Alexandria",
      addressRegion: "Alexandria Governorate",
      addressCountry: "EG",
    },
    servesCuisine: "Egyptian",
    priceRange: "EGP",
    areaServed: {
      "@type": "City",
      name: "Alexandria",
      containedInPlace: {
        "@type": "Country",
        name: "Egypt",
      },
    },
    parentOrganization: {
      "@id": `${SITE_URL}/#organization`,
    },
  };
}

/**
 * 3. WebSite Schema
 */
export function getWebSiteSchema(locale: Locale = "en") {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: `${SITE_URL}/${locale}`,
    name: locale === "ar" ? "سفرة | Sufra" : SITE_NAME,
    inLanguage: locale === "ar" ? "ar-EG" : "en-EG",
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
  };
}

/**
 * 4. Product & Offer Schema (localized canonical URL, clean category, no fake ratings)
 */
export function getProductSchema(
  product: SchemaProductInput,
  locale: Locale = "en"
) {
  const productUrl = `${SITE_URL}/${locale}/products/${product.slug}`;
  const isRasterImage = Boolean(
    product.imageUrl && !product.imageUrl.toLowerCase().split("?")[0].endsWith(".svg")
  );
  const images = isRasterImage
    ? [product.imageUrl!]
    : [`${SITE_URL}/api/og?lang=${locale}&title=${encodeURIComponent(product.name)}`];

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl}#product`,
    name: product.name,
    description:
      product.description ||
      (locale === "ar"
        ? `بوكس وجبة ${product.name} جاهز للطبخ من سفرة بمكونات طازجة مقاسة بالجرام.`
        : `Authentic Egyptian ${product.name} ready-to-cook meal kit with fresh pre-portioned ingredients.`),
    image: images,
    url: productUrl,
    brand: {
      "@type": "Brand",
      name: "Sufra",
    },
    category: normalizePublicCategoryName(product.categoryName),
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: product.currency || "EGP",
      price: Number(product.discountedPrice),
      itemCondition: "https://schema.org/NewCondition",
      availability:
        product.inStock !== false
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: "Sufra",
        url: SITE_URL,
      },
    },
  };
}

/**
 * 5. Recipe Schema (emitted ONLY when full ingredients + HowToStep instructions exist)
 */
export function getRecipeSchema(
  product: SchemaProductInput,
  locale: Locale = "en"
) {
  if (
    !product.ingredients ||
    product.ingredients.length === 0 ||
    !product.steps ||
    product.steps.length === 0
  ) {
    return null;
  }

  const productUrl = `${SITE_URL}/${locale}/products/${product.slug}`;
  const prepMinutes =
    product.prepTimeMinutes && product.prepTimeMinutes > 0
      ? product.prepTimeMinutes
      : 35;
  const durationIso = `PT${prepMinutes}M`;
  const isRasterImage = Boolean(
    product.imageUrl && !product.imageUrl.toLowerCase().split("?")[0].endsWith(".svg")
  );
  const image = isRasterImage
    ? [product.imageUrl!]
    : [`${SITE_URL}/api/og?lang=${locale}&title=${encodeURIComponent(product.name)}`];

  return {
    "@context": "https://schema.org",
    "@type": "Recipe",
    "@id": `${productUrl}#recipe`,
    name:
      locale === "ar"
        ? `وصفة تحضير ${product.name}`
        : `${product.name} Recipe Guide`,
    description:
      product.description ||
      (locale === "ar"
        ? `خطوات تحضير ${product.name} من سفرة بمكونات طازجة مقاسة بالجرام.`
        : `Step-by-step cooking guide and pre-measured ingredients for ${product.name}.`),
    image,
    author: {
      "@type": "Organization",
      name: "Sufra",
      url: SITE_URL,
    },
    prepTime: durationIso,
    totalTime: durationIso,
    recipeYield: `${product.servingsDefault || 2} servings`,
    recipeCategory: normalizePublicCategoryName(product.categoryName),
    recipeCuisine: "Egyptian",
    recipeIngredient: product.ingredients.map((ing) =>
      `${ing.quantity ?? ""} ${ing.unit ?? ""} ${ing.name}`.trim()
    ),
    recipeInstructions: product.steps.map((text, idx) => ({
      "@type": "HowToStep",
      position: idx + 1,
      text,
    })),
  };
}

/**
 * 6. BreadcrumbList Schema
 */
export function getBreadcrumbSchema(
  items: Array<{ name: string; url: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, index) => ({
      "@type": "ListItem",
      position: index + 1,
      name: item.name,
      item: item.url.startsWith("http") ? item.url : `${SITE_URL}${item.url}`,
    })),
  };
}

/**
 * 7. FAQPage Schema
 */
export function getFAQSchema(
  faqs: Array<{ question: string; answer: string }>
) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: faqs.map((faq) => ({
      "@type": "Question",
      name: faq.question,
      acceptedAnswer: {
        "@type": "Answer",
        text: faq.answer,
      },
    })),
  };
}
