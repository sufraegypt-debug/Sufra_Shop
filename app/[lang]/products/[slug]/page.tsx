import { Metadata } from "next";
import { constructMetadata } from "@/lib/seo/metadata";
import { serializeJsonLd } from "@/lib/seo/schema";
import {
  getProductSchema,
  getRecipeSchema,
  getBreadcrumbSchema,
  normalizePublicCategoryName,
} from "@/lib/seo/structuredData";
import ProductDetailClient from "../../../products/[slug]/ProductDetailClient";
import { getDictionary, type Locale } from "@/lib/i18n";
import { notFound } from "next/navigation";
import {
  getProductByIdOrSlug,
  getProducts,
} from "@/lib/modules/products/productService";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ lang: string; slug: string }>;
}): Promise<Metadata> {
  const { lang, slug } = await params;
  const isAr = lang === "ar";
  const locale = (isAr ? "ar" : "en") as Locale;

  try {
    const product = await getProductByIdOrSlug(slug);

    if (!product) {
      return constructMetadata({
        title: isAr ? "المنتج غير موجود" : "Product Not Found",
        description: isAr
          ? "بوكس الوجبة المطلوب غير موجود."
          : "The requested Sufra meal kit could not be found.",
        slug: `/${locale}/products/${slug}`,
        locale,
        noIndex: true,
      });
    }

    const image =
      (product.images && product.images[0]) || product.imageUrl || undefined;
    const name = isAr && product.nameAr ? product.nameAr : product.name;
    const desc =
      (isAr
        ? product.shortDescriptionAr || product.descriptionAr
        : product.shortDescription || product.description) ||
      `${isAr ? "اطبخ" : "Cook"} ${name} ${isAr ? "في البيت مع مكونات طازجة من سفرة." : "at home with fresh pre-measured ingredients from Sufra."}`;

    return constructMetadata({
      title: isAr ? `${name} — بوكس جاهز للطبخ` : `${product.name} Meal Kit`,
      description: desc,
      slug: `/${locale}/products/${product.slug}`,
      image,
      locale,
    });
  } catch {
    return constructMetadata({
      title: isAr ? "بوكس وجبة سفرة" : "Sufra Meal Kit",
      slug: `/${locale}/products/${slug}`,
      locale,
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

  let initialProduct: Awaited<ReturnType<typeof getProductByIdOrSlug>> = null;
  let initialRecommendations: Awaited<ReturnType<typeof getProducts>> = [];

  try {
    const [prod, featured] = await Promise.all([
      getProductByIdOrSlug(slug),
      getProducts({ isFeatured: true }),
    ]);
    initialProduct = prod;
    const pool = featured.length > 0 ? featured : await getProducts();
    initialRecommendations = pool.filter((p) => p.slug !== slug).slice(0, 4);
  } catch (err) {
    console.error("Failed to load product detail:", err);
  }

  if (!initialProduct) {
    notFound();
  }

  const parsedIngredients = (initialProduct.ingredients || []).map((pi) => ({
    name: isAr && pi.nameAr ? pi.nameAr : pi.name,
    quantity: Number(pi.quantity),
    unit: isAr && pi.unitLabelAr ? pi.unitLabelAr : pi.unit,
  }));

  const resolvedSteps =
    isAr && initialProduct.recipe?.stepsAr && initialProduct.recipe.stepsAr.length > 0
      ? initialProduct.recipe.stepsAr
      : initialProduct.recipe?.steps && initialProduct.recipe.steps.length > 0
        ? initialProduct.recipe.steps
        : [];

  const cleanCategoryName = normalizePublicCategoryName(initialProduct.category?.name);

  const productSchemaInput = {
    name: isAr && initialProduct.nameAr ? initialProduct.nameAr : initialProduct.name,
    description:
      (isAr
        ? initialProduct.shortDescriptionAr || initialProduct.descriptionAr
        : initialProduct.shortDescription || initialProduct.description) ||
      undefined,
    slug: initialProduct.slug,
    imageUrl: initialProduct.imageUrl || undefined,
    basePrice: Number(initialProduct.basePrice),
    discountedPrice: Number(initialProduct.discountedPrice),
    inStock: !initialProduct.isOutOfStock,
    categoryName: cleanCategoryName,
    ingredients: parsedIngredients,
    steps: resolvedSteps,
    prepTimeMinutes: initialProduct.prepTime,
    servingsDefault: initialProduct.servingsDefault,
    recipeVideoUrl: initialProduct.recipe?.videoUrl || undefined,
  };

  const productSchemaJson = serializeJsonLd(getProductSchema(productSchemaInput, locale));
  const recipeSchemaObj = getRecipeSchema(productSchemaInput, locale);
  const recipeSchemaJson = recipeSchemaObj ? serializeJsonLd(recipeSchemaObj) : null;
  const breadcrumbSchemaJson = serializeJsonLd(
    getBreadcrumbSchema([
      { name: isAr ? "الرئيسية" : "Home", url: isAr ? "/ar" : "/en" },
      { name: isAr ? "المنيو" : "Menu", url: isAr ? "/ar/menu" : "/en/menu" },
      {
        name: productSchemaInput.name,
        url: isAr
          ? `/ar/products/${initialProduct.slug}`
          : `/en/products/${initialProduct.slug}`,
      },
    ])
  );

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
        initialProduct={initialProduct as any}
        initialRecommendations={initialRecommendations as any}
      />
    </>
  );
}
