/**
 * i18n shared types and utilities — safe to import in both Server AND Client Components.
 * ⚠️ Do NOT add "server-only" here.
 */

export type Locale = "en" | "ar";

export const SUPPORTED_LOCALES: Locale[] = ["en", "ar"];
export const DEFAULT_LOCALE: Locale = "en";

export function isValidLocale(value: string): value is Locale {
  return SUPPORTED_LOCALES.includes(value as Locale);
}

/** Given a locale, returns the ISO lang tag and directionality */
export function getLocaleConfig(locale: Locale): { lang: string; dir: "ltr" | "rtl" } {
  return locale === "ar"
    ? { lang: "ar", dir: "rtl" }
    : { lang: "en", dir: "ltr" };
}

/**
 * Given a pathname and a target locale, return the canonical App-Router path.
 *
 * Always returns an explicit /en/... or /ar/... path so that router.push()
 * works correctly in the client-side Navbar. Bare paths like /menu are NOT
 * returned because client-side navigation does NOT go through server rewrites,
 * so /menu would 404 (the page lives at [lang]/menu).
 *
 * Mapping examples:
 *   /en        + ar  →  /ar
 *   /en/menu   + ar  →  /ar/menu
 *   /ar        + en  →  /en
 *   /ar/menu   + en  →  /en/menu
 */
export function localizePathname(pathname: string, targetLocale: Locale): string {
  // Strip whichever locale prefix is currently present (/ar or /en)
  let stripped: string;
  if (pathname.startsWith("/ar/")) {
    stripped = pathname.slice(3);   // "/ar/menu" → "/menu"
  } else if (pathname === "/ar") {
    stripped = "/";
  } else if (pathname.startsWith("/en/")) {
    stripped = pathname.slice(3);   // "/en/menu" → "/menu"
  } else if (pathname === "/en") {
    stripped = "/";
  } else {
    stripped = pathname;            // bare rewritten path — keep as-is
  }

  if (targetLocale === "ar") {
    return stripped === "/" ? "/ar" : `/ar${stripped}`;
  }
  // English: always explicit /en prefix so client-side router.push resolves correctly
  return stripped === "/" ? "/en" : `/en${stripped}`;
}

/** Given a pathname, detect which locale it belongs to */
export function detectLocaleFromPathname(pathname: string): Locale {
  if (pathname.startsWith("/ar/") || pathname === "/ar") {
    return "ar";
  }
  return "en";
}
