import { SITE_URL, SITE_NAME } from "./metadata";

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
  prepTimeMinutes?: number;
  recipeVideoUrl?: string;
}

/**
 * 1. Organization Schema (Brand entity)
 */
export function getOrganizationSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: "Sufra",
    legalName: "Sufra Egypt",
    url: SITE_URL,
    logo: `${SITE_URL}/sufraLogoRed.svg`,
    description:
      "Sufra provides authentic Ready-to-Cook meal kits in Egypt with pre-portioned fresh ingredients and easy recipes delivered to your door.",
    foundingLocation: {
      "@type": "Place",
      name: "Cairo, Egypt",
    },
    areaServed: {
      "@type": "Country",
      name: "Egypt",
    },
    sameAs: [
      "https://www.facebook.com/profile.php?id=61578422709216",
      "https://www.instagram.com/sufra_egy?igsh=MWFvMTViYW9tbW9haQ==",
      "https://www.linkedin.com/company/sufra-egypt/",
    ],
  };
}

/**
 * 2. WebSite Schema (Search Action)
 */
export function getWebSiteSchema() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_NAME,
    publisher: {
      "@id": `${SITE_URL}/#organization`,
    },
    potentialAction: {
      "@type": "SearchAction",
      target: {
        "@type": "EntryPoint",
        urlTemplate: `${SITE_URL}/menu?search={search_term_string}`,
      },
      "query-input": "required name=search_term_string",
    },
  };
}

/**
 * 3. Product & Offer Schema
 */
export function getProductSchema(product: SchemaProductInput) {
  const productUrl = `${SITE_URL}/products/${product.slug}`;
  const images = product.imageUrl ? [product.imageUrl] : [`${SITE_URL}/Meal.svg`];

  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${productUrl}/#product`,
    name: product.name,
    description:
      product.description ||
      `Authentic Egyptian ${product.name} ready-to-cook meal kit with fresh pre-portioned ingredients.`,
    image: images,
    url: productUrl,
    brand: {
      "@type": "Brand",
      name: "Sufra",
    },
    category: product.categoryName || "Meal Kits",
    offers: {
      "@type": "Offer",
      url: productUrl,
      priceCurrency: product.currency || "EGP",
      price: product.discountedPrice,
      itemCondition: "https://schema.org/NewCondition",
      availability:
        product.inStock !== false
          ? "https://schema.org/InStock"
          : "https://schema.org/OutOfStock",
      seller: {
        "@type": "Organization",
        name: "Sufra",
      },
    },
  };
}

/**
 * 4. Recipe Schema
 */
export function getRecipeSchema(product: SchemaProductInput) {
  if (!product.ingredients || product.ingredients.length === 0) return null;

  const productUrl = `${SITE_URL}/products/${product.slug}`;
  const prepTime = product.prepTimeMinutes ? `PT${product.prepTimeMinutes}M` : "PT35M";

  return {
    "@context": "https://schema.org",
    "@type": "Recipe",
    "@id": `${productUrl}/#recipe`,
    name: `${product.name} Recipe Guide`,
    headline: `How to cook ${product.name} Sufra Meal Kit`,
    description:
      product.description ||
      `Step-by-step cooking guide and pre-measured ingredients for ${product.name}.`,
    image: product.imageUrl ? [product.imageUrl] : [`${SITE_URL}/Meal.svg`],
    author: {
      "@type": "Organization",
      name: "Sufra",
    },
    prepTime,
    cookTime: "PT20M",
    totalTime: "PT55M",
    recipeYield: "2 servings",
    recipeCategory: product.categoryName || "Main Course",
    recipeCuisine: "Egyptian",
    recipeIngredient: product.ingredients.map(
      (ing) => `${ing.quantity || ""} ${ing.unit || ""} ${ing.name}`.trim()
    ),
  };
}

/**
 * 5. BreadcrumbList Schema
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
 * 6. FAQPage Schema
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
