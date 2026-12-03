/**
 * i18n server-only module.
 * ⚠️ Only import this from Server Components / Route Handlers.
 * For types/utilities in Client Components, import from "@/lib/i18n.shared"
 */
import "server-only";

// Re-export shared types and helpers (this re-export is fine — tree-shaking strips the server-only guard for types)
export type { Locale } from "./i18n.shared";
export {
  SUPPORTED_LOCALES,
  DEFAULT_LOCALE,
  isValidLocale,
  getLocaleConfig,
  localizePathname,
  detectLocaleFromPathname,
} from "./i18n.shared";

const dictionaries: Record<string, () => Promise<Record<string, unknown>>> = {
  en: () => import("@/dictionaries/en.json").then((m) => m.default as Record<string, unknown>),
  ar: () => import("@/dictionaries/ar.json").then((m) => m.default as Record<string, unknown>),
};

export async function getDictionary(locale: string): Promise<Record<string, Record<string, string>>> {
  const loader = dictionaries[locale] ?? dictionaries["en"];
  return loader() as Promise<Record<string, Record<string, string>>>;
}
