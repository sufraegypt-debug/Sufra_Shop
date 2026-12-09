import adminEn from "@/dictionaries/admin.en.json";
import adminAr from "@/dictionaries/admin.ar.json";
import type { AdminLocale } from "./format";

export type AdminDictionary = typeof adminEn;

export function getAdminDictionary(locale: AdminLocale): AdminDictionary {
  return locale === "ar" ? adminAr : adminEn;
}

export function interpolate(template: string, vars: Record<string, string | number>): string {
  return Object.entries(vars).reduce(
    (acc, [k, v]) => acc.replaceAll(`{${k}}`, String(v)),
    template
  );
}
