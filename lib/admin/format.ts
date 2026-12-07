export type AdminLocale = "en" | "ar";

/**
 * Formats an EGP decimal/number using Latin digits always (tabular figures),
 * comma thousands separators, and localized unit suffix:
 * EN: "90 EGP" | AR: "90 ج.م"
 */
export function formatEgp(amount: number | string | null | undefined, locale: AdminLocale = "en"): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) {
    return locale === "ar" ? "0 ج.م" : "0 EGP";
  }
  const isWhole = Math.abs(num - Math.round(num)) < 0.005;
  const formatted = new Intl.NumberFormat("en-US", {
    minimumFractionDigits: isWhole ? 0 : 2,
    maximumFractionDigits: 2,
  }).format(num);

  return locale === "ar" ? `${formatted} ج.م` : `${formatted} EGP`;
}

/**
 * Converts integer piasters to EGP and formats cleanly with Latin digits.
 */
export function formatEgpFromPiasters(piasters: number, locale: AdminLocale = "en"): string {
  return formatEgp(piasters / 100, locale);
}

/**
 * Formats integer/decimal numbers using Latin digits & comma separators.
 */
export function formatNumberLatin(value: number | string | null | undefined, maxDecimals = 2): string {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return "0";
  const isWhole = Math.abs(num - Math.round(num)) < 0.0001;
  return new Intl.NumberFormat("en-US", {
    minimumFractionDigits: isWhole ? 0 : Math.min(2, maxDecimals),
    maximumFractionDigits: maxDecimals,
  }).format(num);
}

/**
 * Formats a timestamp in Africa/Cairo timezone with clear readable formatting.
 */
export function formatCairoDateTime(
  input: Date | string | number | null | undefined,
  locale: AdminLocale = "en"
): string {
  if (!input) return "—";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "—";

  // Keep Latin numerals ("-u-nu-latn") per brief Section 1 & 12
  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB-u-nu-latn";
  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(date);
}

/**
 * Formats a date only in Africa/Cairo timezone.
 */
export function formatCairoDate(
  input: Date | string | number | null | undefined,
  locale: AdminLocale = "en"
): string {
  if (!input) return "—";
  const date = input instanceof Date ? input : new Date(input);
  if (Number.isNaN(date.getTime())) return "—";

  const intlLocale = locale === "ar" ? "ar-EG-u-nu-latn" : "en-GB-u-nu-latn";
  return new Intl.DateTimeFormat(intlLocale, {
    timeZone: "Africa/Cairo",
    year: "numeric",
    month: "short",
    day: "2-digit",
  }).format(date);
}

/**
 * Returns human relative time in Arabic ("من ساعتين") or English ("2h ago")
 * computed reliably with Latin digits.
 */
export function formatRelativeTime(
  input: Date | string | number | null | undefined,
  locale: AdminLocale = "en"
): string {
  if (!input) return "—";
  const date = input instanceof Date ? input : new Date(input);
  const diffMs = Date.now() - date.getTime();
  if (Number.isNaN(diffMs)) return "—";

  const diffSec = Math.max(0, Math.floor(diffMs / 1000));
  const diffMin = Math.floor(diffSec / 60);
  const diffHours = Math.floor(diffMin / 60);
  const diffDays = Math.floor(diffHours / 24);

  if (locale === "ar") {
    if (diffMin < 1) return "الآن";
    if (diffMin === 1) return "من دقيقة";
    if (diffMin === 2) return "من دقيقتين";
    if (diffMin < 60) return `من ${diffMin} دقيقة`;
    if (diffHours === 1) return "من ساعة";
    if (diffHours === 2) return "من ساعتين";
    if (diffHours < 24) return `من ${diffHours} ساعات`;
    if (diffDays === 1) return "من يوم";
    if (diffDays === 2) return "من يومين";
    if (diffDays < 30) return `من ${diffDays} يوم`;
    return formatCairoDate(date, "ar");
  }

  if (diffMin < 1) return "Just now";
  if (diffMin < 60) return `${diffMin}m ago`;
  if (diffHours < 24) return `${diffHours}h ago`;
  if (diffDays < 30) return `${diffDays}d ago`;
  return formatCairoDate(date, "en");
}

/**
 * Rewrites Cloudinary URLs to deliver f_auto,q_auto,w_<width> instead of heavy originals.
 */
export function optimizeCloudinaryImage(url: string | null | undefined, width = 800): string {
  if (!url) return "";
  if (url.includes("res.cloudinary.com") && url.includes("/upload/")) {
    if (url.includes("f_auto")) return url;
    return url.replace("/upload/", `/upload/f_auto,q_auto,w_${width}/`);
  }
  return url;
}
