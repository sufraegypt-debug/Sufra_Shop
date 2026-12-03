import { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { constructMetadata } from "@/lib/seo/metadata";
import {
  getProductSchema,
  getRecipeSchema,
  getBreadcrumbSchema,
} from "@/lib/seo/schema";
import ProductDetailClient from "../../../products/[slug]/ProductDetailClient";
import { getDictionary, type Locale } from "@/lib/i18n";
import { getProductArabicCopy } from "@/lib/i18n.catalog";
import { notFound } from "next/navigation";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const isAr = lang === "ar";

  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: { images: true, category: true },
    });

    if (!product) {
      return constructMetadata({
        title: isAr ? "المنتج غير موجود" : "Product Not Found",
        description: isAr
          ? "بوكس الوجبة المطلوب غير موجود."
          : "The requested Sufra meal kit could not be found.",
        noIndex: true,
      });
    }

    const image =
      product.images.find((img) => img.isPrimary)?.imageUrl ||
      product.imageUrl ||
      undefined;

    // Use Arabic name/description if available, fall back to English
    const arCopy = getProductArabicCopy(
      product.slug,
      product.name,
      product.shortDescription,
      product.description
    );
    const name = isAr ? arCopy.nameAr : product.name;
    const desc =
      (isAr ? arCopy.shortDescriptionAr || arCopy.descriptionAr : product.shortDescription || product.description) ||
      `${isAr ? "اطبخ" : "Cook"} ${name} ${isAr ? "في البيت مع مكونات طازجة من سفرة." : "at home with fresh pre-measured ingredients from Sufra."}`;

    return constructMetadata({
      title: isAr ? `${name} — بوكس جاهز للطبخ` : `${product.name} Meal Kit`,
      description: desc,
      slug: isAr ? `/ar/products/${product.slug}` : `/products/${product.slug}`,
      image,
      locale: lang as Locale,
    });
  } catch {
    return constructMetadata({
      title: isAr ? "بوكس وجبة سفرة" : "Sufra Meal Kit",
      slug: isAr ? `/ar/products/${slug}` : `/products/${slug}`,
    });
  }
}

export default async function LocaleProductDetailPage({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}) {
  const { lang, slug } = await params;
  if (!["en", "ar"].includes(lang)) notFound();

  const locale = lang as Locale;
  const dict = await getDictionary(locale);
  const isAr = locale === "ar";

  let productSchemaJson = null;
  let recipeSchemaJson = null;
  let breadcrumbSchemaJson = null;

  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        images: true,
        category: true,
        ingredients: { include: { ingredient: true } },
      },
    });

    if (product) {
      const primaryImage =
        product.images.find((img) => img.isPrimary)?.imageUrl ||
        product.imageUrl ||
        undefined;
      const parsedIngredients = product.ingredients.map((pi) => ({
        name: pi.ingredient.name,
        quantity: Number(pi.quantity),
        unit: pi.unit,
      }));

      const productSchemaInput = {
        name: product.name,
        description: product.description || product.shortDescription || undefined,
        slug: product.slug,
        imageUrl: primaryImage,
        basePrice: Number(product.basePrice),
        discountedPrice: Number(product.discountedPrice),
        inStock: product.isActive,
        categoryName: product.category?.name,
        ingredients: parsedIngredients,
        prepTimeMinutes: product.prepTime,
        recipeVideoUrl: product.recipeVideoUrl || undefined,
      };

      productSchemaJson = JSON.stringify(getProductSchema(productSchemaInput));
      recipeSchemaJson = JSON.stringify(getRecipeSchema(productSchemaInput));
      breadcrumbSchemaJson = JSON.stringify(
        getBreadcrumbSchema([
          { name: isAr ? "الرئيسية" : "Home", url: isAr ? "/ar" : "/" },
          { name: isAr ? "المنيو" : "Menu", url: isAr ? "/ar/menu" : "/menu" },
          {
            name: product.name,
            url: isAr ? `/ar/products/${product.slug}` : `/products/${product.slug}`,
          },
        ])
      );
    }
  } catch (err) {
    console.error("Failed to load product schema:", err);
  }

  return (
    <>
      {productSchemaJson && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: productSchemaJson }}
        />
      )}
      {recipeSchemaJson && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: recipeSchemaJson }}
        />
      )}
      {breadcrumbSchemaJson && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: breadcrumbSchemaJson }}
        />
      )}
      <ProductDetailClient
        slug={slug}
        locale={locale}
        dict={dict.product}
        comingSoonDict={dict.comingSoon}
      />
    </>
  );
}
