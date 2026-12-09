/**
 * Weekly plan & Sufra Wallet catalog configuration.
 *
 * Pricing is intentionally set to `null` until Adham confirms final EGP pricing
 * (box size x meals per week -> price per meal in EGP).
 * Do NOT invent prices here. Once confirmed, set `PLAN_PRICING_CONFIRMED = true`
 * and populate the numeric EGP per-meal rates in `PLAN_PRICING_MATRIX`.
 */

export const PLAN_PEOPLE_OPTIONS = [1, 2, 4] as const;
export type PlanPeopleCount = (typeof PLAN_PEOPLE_OPTIONS)[number];

export const PLAN_MEALS_OPTIONS = [2, 3, 4, 5] as const;
export type PlanMealsCount = (typeof PLAN_MEALS_OPTIONS)[number];

export const PLAN_DELIVERY_DAYS = [
  "saturday",
  "sunday",
  "monday",
  "wednesday",
  "thursday",
] as const;
export type PlanDeliveryDay = (typeof PLAN_DELIVERY_DAYS)[number];

export const PLAN_PROTEIN_FILTERS = ["All", "Beef", "Chicken", "Pasta"] as const;
export type PlanProteinFilter = (typeof PLAN_PROTEIN_FILTERS)[number];

export const PLAN_PRICE_FILTERS = [
  "All",
  "Under 150",
  "150 - 250",
  "Above 250",
] as const;
export type PlanPriceFilter = (typeof PLAN_PRICE_FILTERS)[number];

// TODO(Adham): Set to true and fill EGP per-meal prices below once launch pricing is finalized.
export const PLAN_PRICING_CONFIRMED = false;

export const PLAN_PRICING_MATRIX: Record<
  PlanPeopleCount,
  Record<PlanMealsCount, number | null>
> = {
  1: { 2: null, 3: null, 4: null, 5: null },
  2: { 2: null, 3: null, 4: null, 5: null },
  4: { 2: null, 3: null, 4: null, 5: null },
};

export interface StaticPlanPreset {
  id: string;
  people: PlanPeopleCount;
  mealsPerWeek: PlanMealsCount;
  badgeKey: "solo" | "duo" | "family";
}

export const STATIC_PLAN_PRESETS: StaticPlanPreset[] = [
  { id: "solo-3", people: 1, mealsPerWeek: 3, badgeKey: "solo" },
  { id: "duo-3", people: 2, mealsPerWeek: 3, badgeKey: "duo" },
  { id: "family-4", people: 4, mealsPerWeek: 4, badgeKey: "family" },
];

export function getPlanPricing(
  people: PlanPeopleCount | null,
  mealsPerWeek: PlanMealsCount | null
): { pricePerMeal: number | null; weeklyTotal: number | null } {
  if (!people || !mealsPerWeek || !PLAN_PRICING_CONFIRMED) {
    return { pricePerMeal: null, weeklyTotal: null };
  }
  const pricePerMeal = PLAN_PRICING_MATRIX[people]?.[mealsPerWeek] ?? null;
  if (pricePerMeal === null) {
    return { pricePerMeal: null, weeklyTotal: null };
  }
  return {
    pricePerMeal,
    weeklyTotal: people * mealsPerWeek * pricePerMeal,
  };
}
