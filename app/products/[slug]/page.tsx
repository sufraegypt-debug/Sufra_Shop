import { Metadata } from "next";
import { prisma } from "@/lib/db/prisma";
import { constructMetadata } from "@/lib/seo/metadata";
import {
  getProductSchema,
  getRecipeSchema,
  getBreadcrumbSchema,
} from "@/lib/seo/schema";
import ProductDetailClient from "./ProductDetailClient";

export const dynamic = "force-dynamic";

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;

  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        images: true,
        category: true,
      },
    });

    if (!product) {
      return constructMetadata({
        title: "Product Not Found",
        description: "The requested Sufra meal kit could not be found.",
        noIndex: true,
      });
    }

    const image = product.images.find((img) => img.isPrimary)?.imageUrl || product.imageUrl || undefined;

    return constructMetadata({
      title: `${product.name} Meal Kit`,
      description:
        product.shortDescription ||
        product.description ||
        `Cook delicious ${product.name} at home with fresh pre-measured ingredients and step-by-step recipe from Sufra.`,
      slug: `/products/${product.slug}`,
      image,
    });
  } catch (error) {
    return constructMetadata({
      title: "Sufra Meal Kit",
      slug: `/products/${slug}`,
    });
  }
}

export default async function ProductDetailPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const resolvedParams = await params;
  const slug = resolvedParams.slug;

  let productSchemaJson = null;
  let recipeSchemaJson = null;
  let breadcrumbSchemaJson = null;

  try {
    const product = await prisma.product.findUnique({
      where: { slug },
      include: {
        images: true,
        category: true,
        ingredients: {
          include: {
            ingredient: true,
          },
        },
      },
    });

    if (product) {
      const primaryImage = product.images.find((img) => img.isPrimary)?.imageUrl || product.imageUrl || undefined;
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
          { name: "Home", url: "/" },
          { name: "Menu", url: "/menu" },
          { name: product.name, url: `/products/${product.slug}` },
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
      <ProductDetailClient slug={slug} />
    </>
  );
}
