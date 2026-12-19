export {
  type SchemaProductInput,
  normalizePublicCategoryName,
  getOrganizationSchema,
  getLocalBusinessSchema,
  getWebSiteSchema,
  getProductSchema,
  getRecipeSchema,
  getBreadcrumbSchema,
  getFAQSchema,
} from "./structuredData";

export function serializeJsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/</g, "\\u003c");
}
