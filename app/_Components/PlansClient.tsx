"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import walletIllustration from "@/public/SufraWallet.svg";
import weeklyIllustration from "@/public/SufraWeekly.svg";
import defaultMealImg from "@/public/Meal.svg";
import FAQSection from "./FAQSection";
import ComingSoonModal, { type ComingSoonDictionary } from "./ComingSoonModal";
import { ORDERS_ENABLED } from "@/lib/config/features";
import {
  PLAN_PEOPLE_OPTIONS,
  PLAN_MEALS_OPTIONS,
  PLAN_DELIVERY_DAYS,
  PLAN_PROTEIN_FILTERS,
  PLAN_PRICE_FILTERS,
  STATIC_PLAN_PRESETS,
  getPlanPricing,
  type PlanPeopleCount,
  type PlanMealsCount,
  type PlanDeliveryDay,
  type PlanProteinFilter,
  type PlanPriceFilter,
} from "@/lib/config/plans";
import type { Locale } from "@/lib/i18n.shared";

interface ProductItem {
  id: string;
  name: string;
  nameAr?: string;
  slug: string;
  shortDescription?: string;
  shortDescriptionAr?: string;
  description?: string;
  descriptionAr?: string;
  basePrice: number;
  discountedPrice: number;
  discountBadge?: string;
  imageUrl?: string;
  ingredients?: Array<{ name: string }>;
}

interface PlanWizardState {
  people: PlanPeopleCount | null;
  mealsPerWeek: PlanMealsCount | null;
  protein: PlanProteinFilter;
  priceRange: PlanPriceFilter;
  deliveryDay: PlanDeliveryDay;
  pickedMeals: Record<string, number>;
}

interface AuthUser {
  id: string;
  fullName: string;
  email: string;
}

interface PlansClientProps {
  locale: Locale;
  dict: Record<string, string>;
  comingSoonDict?: ComingSoonDictionary;
}

const STORAGE_KEY = "sufra_plan_wizard_v1";

const DEFAULT_WIZARD_STATE: PlanWizardState = {
  people: null,
  mealsPerWeek: null,
  protein: "All",
  priceRange: "All",
  deliveryDay: "saturday",
  pickedMeals: {},
};

function loadSavedWizardState(): PlanWizardState {
  if (typeof window === "undefined") return DEFAULT_WIZARD_STATE;
  try {
    const raw = window.sessionStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_WIZARD_STATE;
    const parsed = JSON.parse(raw) as Partial<PlanWizardState>;
    return {
      people: parsed.people ?? null,
      mealsPerWeek: parsed.mealsPerWeek ?? null,
      protein: parsed.protein ?? "All",
      priceRange: parsed.priceRange ?? "All",
      deliveryDay: parsed.deliveryDay ?? "saturday",
      pickedMeals: parsed.pickedMeals ?? {},
    };
  } catch {
    return DEFAULT_WIZARD_STATE;
  }
}

function PlansClientInner({ locale, dict, comingSoonDict }: PlansClientProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";

  const stepParam = searchParams.get("step");
  const parsedStep = stepParam ? parseInt(stepParam, 10) : 0;
  const activeStep = Number.isNaN(parsedStep) || parsedStep < 0 || parsedStep > 6 ? 0 : parsedStep;

  const [wizard, setWizard] = useState<PlanWizardState>(DEFAULT_WIZARD_STATE);
  const [hydrated, setHydrated] = useState(false);

  const [products, setProducts] = useState<ProductItem[]>([]);
  const [loadingProducts, setLoadingProducts] = useState(false);
  const [ignorePreferenceFilter, setIgnorePreferenceFilter] = useState(false);
  const [authUser, setAuthUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);

  // Restore saved wizard state from sessionStorage after mount
  useEffect(() => {
    const saved = loadSavedWizardState();
    Promise.resolve().then(() => {
      setWizard(saved);
      setHydrated(true);
    });
  }, []);

  // Persist wizard state to sessionStorage
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    try {
      window.sessionStorage.setItem(STORAGE_KEY, JSON.stringify(wizard));
    } catch {
      // ignore storage quota errors
    }
  }, [hydrated, wizard]);

  // Fetch products only when entering meal selection or confirm steps
  useEffect(() => {
    if (activeStep < 5 || products.length > 0) return;
    let active = true;

    async function fetchDishes() {
      setLoadingProducts(true);
      try {
        const res = await fetch("/api/v1/products");
        const json = await res.json();
        if (active && json.success && Array.isArray(json.data)) {
          setProducts(json.data);
        }
      } catch (err) {
        console.error("Failed to fetch dishes for plan builder:", err);
      } finally {
        if (active) setLoadingProducts(false);
      }
    }

    fetchDishes();
    return () => {
      active = false;
    };
  }, [activeStep, products.length]);

  // Check current login state on final step (never calls wallet or payment APIs)
  useEffect(() => {
    if (activeStep !== 6) return;
    let active = true;

    async function checkAuth() {
      try {
        const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
        const json = await res.json();
        if (active) {
          setAuthUser(res.ok && json.success && json.data ? json.data : null);
          setAuthChecked(true);
        }
      } catch {
        if (active) {
          setAuthUser(null);
          setAuthChecked(true);
        }
      }
    }

    checkAuth();
    return () => {
      active = false;
    };
  }, [activeStep]);

  const goToStep = (nextStep: number) => {
    if (nextStep <= 0) {
      router.push(`${prefix}/plans`, { scroll: true });
    } else {
      router.push(`${prefix}/plans?step=${nextStep}`, { scroll: true });
    }
  };

  const startPresetPlan = (people: PlanPeopleCount, mealsPerWeek: PlanMealsCount) => {
    setWizard((prev) => ({
      ...prev,
      people,
      mealsPerWeek,
      pickedMeals: {},
    }));
    goToStep(3);
  };

  const dayLabel = (day: PlanDeliveryDay) => {
    const map: Record<PlanDeliveryDay, string> = {
      saturday: dict.daySaturday,
      sunday: dict.daySunday,
      monday: dict.dayMonday,
      wednesday: dict.dayWednesday,
      thursday: dict.dayThursday,
    };
    return map[day];
  };

  const proteinLabel = (p: PlanProteinFilter) => {
    const map: Record<PlanProteinFilter, string> = {
      All: dict.proteinAll,
      Beef: dict.proteinBeef,
      Chicken: dict.proteinChicken,
      Pasta: dict.proteinPasta,
    };
    return map[p];
  };

  const priceRangeLabel = (r: PlanPriceFilter) => {
    const map: Record<PlanPriceFilter, string> = {
      All: dict.priceAll,
      "Under 150": dict.priceUnder150,
      "150 - 250": dict.price150to250,
      "Above 250": dict.priceAbove250,
    };
    return map[r];
  };

  const pricing = getPlanPricing(wizard.people, wizard.mealsPerWeek);

  const totalMealsPicked = useMemo(
    () => Object.values(wizard.pickedMeals).reduce((sum, count) => sum + count, 0),
    [wizard.pickedMeals]
  );

  const filteredProducts = useMemo(() => {
    if (ignorePreferenceFilter) return products;
    return products.filter((p) => {
      if (wizard.priceRange === "Under 150" && p.discountedPrice >= 150) return false;
      if (
        wizard.priceRange === "150 - 250" &&
        (p.discountedPrice < 150 || p.discountedPrice > 250)
      ) {
        return false;
      }
      if (wizard.priceRange === "Above 250" && p.discountedPrice <= 250) return false;

      if (wizard.protein !== "All" && p.ingredients) {
        const key = wizard.protein.toLowerCase();
        if (!p.ingredients.some((i) => i.name.toLowerCase().includes(key))) return false;
      }
      return true;
    });
  }, [ignorePreferenceFilter, products, wizard.priceRange, wizard.protein]);

  const adjustMealCount = (productId: string, delta: number) => {
    const targetMeals = wizard.mealsPerWeek ?? 0;
    if (targetMeals <= 0) return;

    setWizard((prev) => {
      const current = prev.pickedMeals[productId] || 0;
      const currentTotal = Object.values(prev.pickedMeals).reduce((s, c) => s + c, 0);
      const nextCount = current + delta;

      if (nextCount < 0) return prev;
      if (delta > 0 && currentTotal >= targetMeals) return prev;

      const nextPicked = { ...prev.pickedMeals };
      if (nextCount === 0) {
        delete nextPicked[productId];
      } else {
        nextPicked[productId] = nextCount;
      }
      return { ...prev, pickedMeals: nextPicked };
    });
  };

  const faqItems = [
    { id: 1, question: dict.faq1Q, answer: dict.faq1A },
    { id: 2, question: dict.faq2Q, answer: dict.faq2A },
    { id: 3, question: dict.faq3Q, answer: dict.faq3A },
    { id: 4, question: dict.faq4Q, answer: dict.faq4A },
  ];

  const handleConfirmPlan = () => {
    if (!ORDERS_ENABLED) {
      setComingSoonOpen(true);
    }
  };

  const displayName = (p: ProductItem) => (isRtl && p.nameAr ? p.nameAr : p.name);
  const displayDesc = (p: ProductItem) =>
    isRtl && (p.shortDescriptionAr || p.descriptionAr)
      ? p.shortDescriptionAr || p.descriptionAr
      : p.shortDescription || p.description || "";

  // ─── LANDING VIEW (step === 0) ─────────────────────────────────────────────
  if (activeStep === 0) {
    return (
      <main className="flex-1 w-full pb-14">
        {/* 1. HERO: Sufra Wallet & Weekly Plans */}
        <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8 md:py-10">
          <div className="bg-[#EC1C24] text-white rounded-3xl px-6 sm:px-10 lg:px-12 py-8 sm:py-12 flex flex-col md:flex-row items-center justify-between gap-8 overflow-hidden shadow-sm">
            <div className="w-full md:w-3/5 flex flex-col items-start text-start space-y-5 z-10">
              <span className="inline-block bg-[#FFEB3B] text-black text-xs font-extrabold px-3.5 py-1 rounded-full">
                {dict.heroBadge}
              </span>
              <h1 className="text-3xl sm:text-4xl lg:text-[42px] font-extrabold leading-tight tracking-tight">
                {dict.heroTitle}
              </h1>
              <p className="text-white/95 text-sm sm:text-base lg:text-lg font-medium leading-relaxed max-w-xl">
                {dict.heroSubtitle}
              </p>
              <div className="w-full sm:w-auto flex flex-col sm:flex-row items-stretch sm:items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => goToStep(1)}
                  className="bg-[#FFEB3B] hover:bg-[#f3df32] text-black font-bold text-base sm:text-lg py-3.5 px-8 rounded-full transition-all duration-200 hover:scale-[1.01] active:scale-[0.98] cursor-pointer text-center"
                >
                  {dict.choosePlanCta}
                </button>
                <button
                  type="button"
                  onClick={() => setComingSoonOpen(true)}
                  className="bg-white/15 hover:bg-white/25 border border-white/40 text-white font-bold text-sm sm:text-base py-3.5 px-6 rounded-full transition-all cursor-pointer text-center"
                >
                  {dict.topUpCta}
                </button>
              </div>
            </div>

            <div className="w-full md:w-2/5 flex justify-center relative">
              <div className="relative w-64 sm:w-80 h-56 sm:h-72">
                <Image
                  src={walletIllustration}
                  alt={dict.heroTitle}
                  fill
                  priority
                  className="object-contain drop-shadow-xl"
                />
              </div>
            </div>
          </div>
        </section>

        {/* 2. SUFRA WALLET EXPLAINER */}
        <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-4">
          <div className="bg-[#FFEB3B] text-black rounded-3xl px-6 sm:px-10 lg:px-12 py-8 sm:py-10 flex flex-col md:flex-row items-center justify-between gap-8">
            <div className="w-full md:w-2/5 flex justify-center">
              <div className="relative w-64 sm:w-72 h-52 sm:h-60">
                <Image
                  src={weeklyIllustration}
                  alt={dict.walletExplainTitle}
                  fill
                  className="object-contain drop-shadow-lg"
                />
              </div>
            </div>
            <div className="w-full md:w-3/5 flex flex-col items-start text-start space-y-4">
              <h2 className="text-2xl sm:text-3xl font-extrabold text-black tracking-tight">
                {dict.walletExplainTitle}
              </h2>
              <p className="text-black/85 text-sm sm:text-base font-medium leading-relaxed max-w-xl">
                {dict.walletExplainBody}
              </p>
              <button
                type="button"
                onClick={() => goToStep(1)}
                className="bg-[#EC1C24] hover:bg-[#d0161d] text-white font-bold text-base py-3 px-7 rounded-full transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
              >
                {dict.choosePlanCta}
              </button>
            </div>
          </div>
        </section>

        {/* 3. HOW IT WORKS (4 STEPS) */}
        <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-10">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-[#EC1C24] text-center mb-8">
            {dict.howTitle}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {[
              { title: dict.step1Title, desc: dict.step1Desc },
              { title: dict.step2Title, desc: dict.step2Desc },
              { title: dict.step3Title, desc: dict.step3Desc },
              { title: dict.step4Title, desc: dict.step4Desc },
            ].map((item, idx) => (
              <div
                key={item.title}
                className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs flex flex-col items-start text-start space-y-3"
              >
                <span className="w-10 h-10 rounded-full bg-[#FFEB3B] text-black font-extrabold text-base flex items-center justify-center">
                  {idx + 1}
                </span>
                <h3 className="text-lg font-bold text-gray-900">{item.title}</h3>
                <p className="text-sm text-gray-600 leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </section>

        {/* 4. STATIC PLAN PREVIEW CARDS */}
        <section className="w-full max-w-7xl mx-auto px-4 sm:px-6 py-8">
          <div className="text-center max-w-2xl mx-auto mb-8">
            <h2 className="text-2xl sm:text-3xl font-extrabold text-[#333333] mb-2">
              {dict.staticPlansTitle}
            </h2>
            <p className="text-sm sm:text-base text-gray-600 font-medium">
              {dict.staticPlansSubtitle}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {STATIC_PLAN_PRESETS.map((preset, index) => {
              const presetPrice = getPlanPricing(preset.people, preset.mealsPerWeek);
              const titleMap = {
                solo: dict.planSolo,
                duo: dict.planDuo,
                family: dict.planFamily,
              };
              const isHighlighted = index === 1;

              return (
                <div
                  key={preset.id}
                  className={`rounded-3xl p-6 sm:p-8 flex flex-col justify-between border shadow-xs ${
                    isHighlighted
                      ? "bg-[#FEF9C3] border-[#FFEB3B]"
                      : "bg-white border-gray-200"
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2 mb-4">
                      <h3 className="text-xl font-extrabold text-[#EC1C24]">
                        {titleMap[preset.badgeKey]}
                      </h3>
                      <span className="bg-[#EC1C24] text-white text-[11px] font-bold px-3 py-1 rounded-full">
                        {dict.openingSoonBadge}
                      </span>
                    </div>

                    <p className="text-base font-bold text-gray-900 mb-4">
                      {preset.people}{" "}
                      {preset.people === 1 ? dict.person : dict.people} ·{" "}
                      {preset.mealsPerWeek} {dict.mealsPerWeek}
                    </p>

                    <div className="space-y-2 border-t border-gray-200/80 pt-4 mb-6 text-sm">
                      <div className="flex items-center justify-between">
                        <span className="text-gray-600">{dict.pricePerMeal}</span>
                        <span className="font-bold text-gray-900">
                          {presetPrice.pricePerMeal !== null
                            ? `${presetPrice.pricePerMeal} ${dict.egp}`
                            : dict.pricePending}
                        </span>
                      </div>
                      <div className="flex items-center justify-between">
                        <span className="text-gray-600">{dict.weeklyTotal}</span>
                        <span className="font-extrabold text-[#EC1C24]">
                          {presetPrice.weeklyTotal !== null
                            ? `${presetPrice.weeklyTotal} ${dict.egp}`
                            : dict.pricePending}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => startPresetPlan(preset.people, preset.mealsPerWeek)}
                    className="w-full bg-[#EC1C24] hover:bg-[#d0161d] text-white font-bold text-base py-3 px-6 rounded-full transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer"
                  >
                    {dict.previewChoose}
                  </button>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. WALLET & PLANS FAQ */}
        <FAQSection locale={locale} dict={{ faqTitle: dict.faqTitle }} items={faqItems} />

        <ComingSoonModal
          isOpen={comingSoonOpen}
          onClose={() => setComingSoonOpen(false)}
          locale={locale}
          dict={comingSoonDict}
        />
      </main>
    );
  }

  // ─── STEP-BY-STEP WIZARD (steps 1..6) ──────────────────────────────────────
  const progressPercent = Math.round((activeStep / 6) * 100);

  return (
    <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 py-6 sm:py-10">
      {/* Top Bar: Back to overview + Progress */}
      <div className="mb-6 space-y-3">
        <div className="flex items-center justify-between gap-2 text-xs sm:text-sm">
          <button
            type="button"
            onClick={() => goToStep(0)}
            className="font-semibold text-gray-600 hover:text-[#EC1C24] cursor-pointer"
          >
            {dict.backToOverview}
          </button>
          <span className="font-bold text-[#EC1C24]">
            {dict.stepProgress} {activeStep} {dict.of} 6
          </span>
        </div>

        <div className="w-full h-2.5 bg-[#FEF9C3] rounded-full overflow-hidden">
          <div
            className="h-full bg-[#EC1C24] rounded-full transition-all duration-300"
            style={{ width: `${progressPercent}%` }}
          />
        </div>

        {/* Persistent Summary Strip showing choices made so far */}
        {(wizard.people || wizard.mealsPerWeek || activeStep >= 3) && (
          <div className="flex flex-wrap items-center gap-2 pt-1 text-xs">
            {wizard.people && (
              <span className="bg-gray-100 text-gray-800 font-semibold px-3 py-1 rounded-full">
                {wizard.people} {wizard.people === 1 ? dict.person : dict.people}
              </span>
            )}
            {wizard.mealsPerWeek && (
              <span className="bg-gray-100 text-gray-800 font-semibold px-3 py-1 rounded-full">
                {wizard.mealsPerWeek} {dict.mealsPerWeek}
              </span>
            )}
            {activeStep >= 3 && (
              <span className="bg-gray-100 text-gray-800 font-semibold px-3 py-1 rounded-full">
                {dayLabel(wizard.deliveryDay)}
              </span>
            )}
            <span className="bg-[#FEF9C3] text-black font-bold px-3 py-1 rounded-full">
              {dict.weeklyTotal}:{" "}
              {pricing.weeklyTotal !== null
                ? `${pricing.weeklyTotal} ${dict.egp}`
                : dict.pricePending}
            </span>
          </div>
        )}
      </div>

      {/* STEP 1 OF 4: HOW MANY PEOPLE */}
      {activeStep === 1 && (
        <section className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#EC1C24]">
              {dict.step1Heading}
            </h1>
            <p className="text-sm text-gray-600 mt-1">{dict.step1Sub}</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {PLAN_PEOPLE_OPTIONS.map((count) => {
              const selected = wizard.people === count;
              return (
                <button
                  key={count}
                  type="button"
                  onClick={() => setWizard((prev) => ({ ...prev, people: count }))}
                  className={`p-6 rounded-2xl border-2 text-start transition-all cursor-pointer ${
                    selected
                      ? "bg-[#FEF9C3] border-[#EC1C24] shadow-sm"
                      : "bg-white border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div className="text-3xl font-extrabold text-[#EC1C24] mb-1">
                    {count}
                  </div>
                  <div className="text-base font-bold text-gray-900">
                    {count === 1 ? dict.person : dict.people}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-100 gap-3">
            <button
              type="button"
              onClick={() => goToStep(0)}
              className="border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white rounded-full px-6 py-2.5 text-sm font-bold transition-colors cursor-pointer"
            >
              {dict.backBtn}
            </button>
            <button
              type="button"
              disabled={!wizard.people}
              onClick={() => goToStep(2)}
              className="bg-[#EC1C24] hover:bg-[#d0161d] disabled:opacity-40 text-white rounded-full px-8 py-3 text-sm sm:text-base font-bold transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              {dict.nextBtn}
            </button>
          </div>
        </section>
      )}

      {/* STEP 2 OF 4: MEALS PER WEEK */}
      {activeStep === 2 && (
        <section className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#EC1C24]">
              {dict.step2Heading}
            </h1>
            <p className="text-sm text-gray-600 mt-1">{dict.step2Sub}</p>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
            {PLAN_MEALS_OPTIONS.map((meals) => {
              const selected = wizard.mealsPerWeek === meals;
              const optionPricing = getPlanPricing(wizard.people, meals);
              return (
                <button
                  key={meals}
                  type="button"
                  onClick={() =>
                    setWizard((prev) => ({
                      ...prev,
                      mealsPerWeek: meals,
                      pickedMeals: {},
                    }))
                  }
                  className={`p-5 rounded-2xl border-2 text-start transition-all cursor-pointer flex flex-col justify-between ${
                    selected
                      ? "bg-[#FEF9C3] border-[#EC1C24] shadow-sm"
                      : "bg-white border-gray-200 hover:border-gray-300"
                  }`}
                >
                  <div>
                    <div className="text-3xl font-extrabold text-[#EC1C24] mb-1">
                      {meals}
                    </div>
                    <div className="text-sm font-bold text-gray-900">
                      {dict.mealsPerWeek}
                    </div>
                  </div>
                  <div className="mt-4 pt-3 border-t border-gray-200/70 text-xs font-semibold text-gray-700">
                    {optionPricing.weeklyTotal !== null
                      ? `${optionPricing.weeklyTotal} ${dict.egp}`
                      : dict.pricePending}
                  </div>
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-100 gap-3">
            <button
              type="button"
              onClick={() => goToStep(1)}
              className="border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white rounded-full px-6 py-2.5 text-sm font-bold transition-colors cursor-pointer"
            >
              {dict.backBtn}
            </button>
            <button
              type="button"
              disabled={!wizard.mealsPerWeek}
              onClick={() => goToStep(3)}
              className="bg-[#EC1C24] hover:bg-[#d0161d] disabled:opacity-40 text-white rounded-full px-8 py-3 text-sm sm:text-base font-bold transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              {dict.nextBtn}
            </button>
          </div>
        </section>
      )}

      {/* STEP 3 OF 4: PREFERENCES & DELIVERY DAY */}
      {activeStep === 3 && (
        <section className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#EC1C24]">
              {dict.step3Heading}
            </h1>
            <p className="text-sm text-gray-600 mt-1">{dict.step3Sub}</p>
          </div>

          {/* Protein Preference */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-gray-900">{dict.proteinLabel}</h2>
            <div className="flex flex-wrap gap-2.5">
              {PLAN_PROTEIN_FILTERS.map((prot) => {
                const active = wizard.protein === prot;
                return (
                  <button
                    key={prot}
                    type="button"
                    onClick={() => setWizard((prev) => ({ ...prev, protein: prot }))}
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                      active
                        ? "bg-[#EC1C24] text-white border-[#EC1C24]"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    {proteinLabel(prot)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Price Category */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-gray-900">{dict.priceRangeLabel}</h2>
            <div className="flex flex-wrap gap-2.5">
              {PLAN_PRICE_FILTERS.map((range) => {
                const active = wizard.priceRange === range;
                return (
                  <button
                    key={range}
                    type="button"
                    onClick={() => setWizard((prev) => ({ ...prev, priceRange: range }))}
                    className={`px-4 py-2 rounded-full text-xs sm:text-sm font-bold border transition-all cursor-pointer ${
                      active
                        ? "bg-[#FFEB3B] text-black border-[#EC1C24]"
                        : "bg-gray-50 text-gray-700 border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    {priceRangeLabel(range)}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Delivery Day */}
          <div className="space-y-3">
            <h2 className="text-sm font-bold text-gray-900">{dict.deliveryDayLabel}</h2>
            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
              {PLAN_DELIVERY_DAYS.map((day) => {
                const active = wizard.deliveryDay === day;
                return (
                  <button
                    key={day}
                    type="button"
                    onClick={() => setWizard((prev) => ({ ...prev, deliveryDay: day }))}
                    className={`px-4 py-3 rounded-2xl text-xs sm:text-sm font-bold border-2 transition-all cursor-pointer text-center ${
                      active
                        ? "bg-[#FEF9C3] text-black border-[#EC1C24]"
                        : "bg-white text-gray-700 border-gray-200 hover:border-gray-300"
                    }`}
                  >
                    {dayLabel(day)}
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-100 gap-3">
            <button
              type="button"
              onClick={() => goToStep(2)}
              className="border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white rounded-full px-6 py-2.5 text-sm font-bold transition-colors cursor-pointer"
            >
              {dict.backBtn}
            </button>
            <button
              type="button"
              onClick={() => goToStep(4)}
              className="bg-[#EC1C24] hover:bg-[#d0161d] text-white rounded-full px-8 py-3 text-sm sm:text-base font-bold transition-all cursor-pointer"
            >
              {dict.nextBtn}
            </button>
          </div>
        </section>
      )}

      {/* STEP 4 OF 4: SUMMARY */}
      {activeStep === 4 && (
        <section className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#EC1C24]">
              {dict.step4Heading}
            </h1>
            <p className="text-sm text-gray-600 mt-1">{dict.step4Sub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#FEF9C3] rounded-2xl p-6 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-gray-700">{dict.summaryBoxSize}</span>
                <span className="font-bold text-black">
                  {wizard.people ?? 2}{" "}
                  {(wizard.people ?? 2) === 1 ? dict.person : dict.people}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-700">{dict.summaryMeals}</span>
                <span className="font-bold text-black">
                  {wizard.mealsPerWeek ?? 3} {dict.mealsPerWeek}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-700">{dict.summaryDelivery}</span>
                <span className="font-bold text-black">
                  {dayLabel(wizard.deliveryDay)}
                </span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-700">{dict.summaryPrefs}</span>
                <span className="font-bold text-black">
                  {proteinLabel(wizard.protein)} · {priceRangeLabel(wizard.priceRange)}
                </span>
              </div>
              <div className="border-t border-yellow-300 pt-3 flex items-center justify-between text-base">
                <span className="font-extrabold text-black">{dict.summaryPrice}</span>
                <span className="font-extrabold text-[#EC1C24]">
                  {pricing.weeklyTotal !== null
                    ? `${pricing.weeklyTotal} ${dict.egp}`
                    : dict.pricePending}
                </span>
              </div>
            </div>

            <div className="bg-gray-50 rounded-2xl p-6 space-y-3">
              <h2 className="text-base font-extrabold text-gray-900">
                {dict.summaryIncludedTitle}
              </h2>
              <ul className="space-y-2.5 text-sm text-gray-700">
                <li className="flex items-start gap-2">
                  <span className="text-[#EC1C24] font-bold">✓</span>
                  <span>{dict.summaryIncluded1}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#EC1C24] font-bold">✓</span>
                  <span>{dict.summaryIncluded2}</span>
                </li>
                <li className="flex items-start gap-2">
                  <span className="text-[#EC1C24] font-bold">✓</span>
                  <span>{dict.summaryIncluded3}</span>
                </li>
              </ul>
            </div>
          </div>

          <div className="flex items-center justify-between pt-4 border-t border-gray-100 gap-3">
            <button
              type="button"
              onClick={() => goToStep(3)}
              className="border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white rounded-full px-6 py-2.5 text-sm font-bold transition-colors cursor-pointer"
            >
              {dict.backBtn}
            </button>
            <button
              type="button"
              onClick={() => goToStep(5)}
              className="bg-[#EC1C24] hover:bg-[#d0161d] text-white rounded-full px-8 py-3 text-sm sm:text-base font-bold transition-all cursor-pointer"
            >
              {dict.continueBtn}
            </button>
          </div>
        </section>
      )}

      {/* STEP 5: PICK THE MEALS */}
      {activeStep === 5 && (
        <section className="space-y-6">
          <div className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h1 className="text-2xl sm:text-3xl font-extrabold text-[#EC1C24]">
                  {dict.step5Heading}
                </h1>
                <p className="text-sm text-gray-600 mt-1">{dict.step5Sub}</p>
              </div>
              <div className="bg-[#FFEB3B] text-black px-5 py-2.5 rounded-full font-extrabold text-sm self-start sm:self-auto">
                {totalMealsPicked} {dict.of} {wizard.mealsPerWeek ?? 3}{" "}
                {dict.mealsPickedCounter}
              </div>
            </div>

            {(wizard.protein !== "All" || wizard.priceRange !== "All") && (
              <div className="mt-4">
                <button
                  type="button"
                  onClick={() => setIgnorePreferenceFilter((v) => !v)}
                  className="text-xs font-bold text-[#EC1C24] underline cursor-pointer"
                >
                  {ignorePreferenceFilter ? dict.filterByPrefs : dict.showAllDishes}
                </button>
              </div>
            )}
          </div>

          {loadingProducts ? (
            <div className="py-16 text-center">
              <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[#EC1C24] border-t-transparent mb-3" />
              <p className="text-sm text-gray-500 font-medium">{dict.loadingDishes}</p>
            </div>
          ) : filteredProducts.length === 0 ? (
            <div className="bg-gray-50 border border-gray-200 rounded-3xl p-8 text-center space-y-4">
              <p className="text-sm font-semibold text-gray-700">
                {dict.noFilteredDishes}
              </p>
              <button
                type="button"
                onClick={() => setIgnorePreferenceFilter(true)}
                className="bg-[#EC1C24] text-white font-bold text-sm px-6 py-2.5 rounded-full cursor-pointer"
              >
                {dict.showAllDishes}
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
              {filteredProducts.map((item, index) => {
                const bgVariant = index % 2 === 0 ? "bg-[#FFEF43]" : "bg-[#ED1C24]";
                const count = wizard.pickedMeals[item.id] || 0;
                const targetMeals = wizard.mealsPerWeek ?? 3;
                const canAddMore = totalMealsPicked < targetMeals;

                return (
                  <div
                    key={item.id}
                    className={`bg-white border-2 rounded-2xl p-3 flex flex-col justify-between shadow-xs transition-all ${
                      count > 0 ? "border-[#EC1C24]" : "border-gray-200"
                    }`}
                  >
                    <div>
                      <div
                        className={`relative w-full h-40 rounded-xl flex items-center justify-center overflow-hidden mb-3 ${bgVariant}`}
                      >
                        <Image
                          src={item.imageUrl || defaultMealImg}
                          alt={displayName(item)}
                          width={140}
                          height={110}
                          className="object-contain max-h-full"
                        />
                      </div>
                      <h3 dir="auto" className="text-xl font-bold text-gray-900 mb-1">
                        {displayName(item)}
                      </h3>
                      <p dir="auto" className="text-xs text-gray-500 line-clamp-2 mb-3">
                        {displayDesc(item)}
                      </p>
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-gray-100">
                      <span className="text-sm font-extrabold text-gray-900" dir="ltr">
                        {item.discountedPrice} {dict.egp}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          disabled={count <= 0}
                          onClick={() => adjustMealCount(item.id, -1)}
                          aria-label={dict.removeMeal}
                          className="w-8 h-8 rounded-full border border-gray-300 text-gray-800 font-bold flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          −
                        </button>
                        <span className="min-w-[20px] text-center text-sm font-extrabold">
                          {count}
                        </span>
                        <button
                          type="button"
                          disabled={!canAddMore}
                          onClick={() => adjustMealCount(item.id, 1)}
                          aria-label={dict.addMeal}
                          className="w-8 h-8 rounded-full bg-[#EC1C24] text-white font-bold flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="flex items-center justify-between pt-4 gap-3">
            <button
              type="button"
              onClick={() => goToStep(4)}
              className="border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white rounded-full px-6 py-2.5 text-sm font-bold transition-colors cursor-pointer"
            >
              {dict.backBtn}
            </button>
            <button
              type="button"
              disabled={totalMealsPicked !== (wizard.mealsPerWeek ?? 3)}
              onClick={() => goToStep(6)}
              className="bg-[#EC1C24] hover:bg-[#d0161d] disabled:opacity-40 text-white rounded-full px-8 py-3 text-sm sm:text-base font-bold transition-all cursor-pointer disabled:cursor-not-allowed"
            >
              {dict.nextBtn}
            </button>
          </div>
        </section>
      )}

      {/* STEP 6: FINAL SCREEN (SIGN IN & CONFIRM -> COMING SOON GATE) */}
      {activeStep === 6 && (
        <section className="bg-white border border-gray-200 rounded-3xl p-6 sm:p-8 shadow-xs space-y-6">
          <div>
            <h1 className="text-2xl sm:text-3xl font-extrabold text-[#EC1C24]">
              {dict.step6Heading}
            </h1>
            <p className="text-sm text-gray-600 mt-1">{dict.step6Sub}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="bg-[#FEF9C3] rounded-2xl p-6 space-y-3 text-sm">
              <h2 className="text-base font-extrabold text-black">
                {dict.selectedMealsTitle}
              </h2>
              <ul className="space-y-2">
                {Object.entries(wizard.pickedMeals).map(([prodId, qty]) => {
                  const found = products.find((p) => p.id === prodId);
                  return (
                    <li
                      key={prodId}
                      className="flex items-center justify-between text-black font-medium"
                    >
                      <span>{found ? displayName(found) : prodId}</span>
                      <span className="font-bold">× {qty}</span>
                    </li>
                  );
                })}
              </ul>
              <div className="border-t border-yellow-300 pt-3 flex items-center justify-between">
                <span className="font-bold text-black">{dict.summaryDelivery}</span>
                <span className="font-bold text-black">{dayLabel(wizard.deliveryDay)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="font-extrabold text-black">{dict.summaryPrice}</span>
                <span className="font-extrabold text-[#EC1C24]">
                  {pricing.weeklyTotal !== null
                    ? `${pricing.weeklyTotal} ${dict.egp}`
                    : dict.pricePending}
                </span>
              </div>
            </div>

            <div className="bg-gray-50 rounded-2xl p-6 flex flex-col justify-between space-y-4">
              {authChecked && authUser ? (
                <div className="space-y-1">
                  <p className="text-xs font-bold text-gray-500 uppercase">
                    {dict.signedInAs}
                  </p>
                  <p className="text-base font-extrabold text-gray-900">
                    {authUser.fullName}
                  </p>
                  <p className="text-xs text-gray-600">{authUser.email}</p>
                </div>
              ) : (
                <div className="space-y-3">
                  <h2 className="text-base font-extrabold text-gray-900">
                    {dict.signInPromptTitle}
                  </h2>
                  <p className="text-xs sm:text-sm text-gray-600">
                    {dict.signInPromptBody}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-2.5 pt-1">
                    <Link
                      href={`${prefix}/login?next=${encodeURIComponent(`${prefix}/plans?step=6`)}`}
                      className="flex-1 bg-[#FFEB3B] hover:bg-[#f3df32] text-black font-bold text-sm py-2.5 px-5 rounded-full text-center transition-colors"
                    >
                      {dict.signInBtn}
                    </Link>
                    <Link
                      href={`${prefix}/signup?next=${encodeURIComponent(`${prefix}/plans?step=6`)}`}
                      className="flex-1 bg-white border border-[#EC1C24] text-[#EC1C24] hover:bg-red-50 font-bold text-sm py-2.5 px-5 rounded-full text-center transition-colors"
                    >
                      {dict.signUpBtn}
                    </Link>
                  </div>
                </div>
              )}

              <button
                type="button"
                onClick={handleConfirmPlan}
                className="w-full bg-[#EC1C24] hover:bg-[#d0161d] text-white font-bold text-base sm:text-lg py-3.5 px-6 rounded-full transition-all hover:scale-[1.01] active:scale-[0.98] cursor-pointer text-center"
              >
                {dict.confirmBtn}
              </button>
            </div>
          </div>

          <div className="flex items-center justify-start pt-4 border-t border-gray-100">
            <button
              type="button"
              onClick={() => goToStep(5)}
              className="border border-[#E52829] text-[#E52829] hover:bg-[#E52829] hover:text-white rounded-full px-6 py-2.5 text-sm font-bold transition-colors cursor-pointer"
            >
              {dict.backBtn}
            </button>
          </div>
        </section>
      )}

      <ComingSoonModal
        isOpen={comingSoonOpen}
        onClose={() => setComingSoonOpen(false)}
        locale={locale}
        dict={comingSoonDict}
      />
    </main>
  );
}

export default function PlansClient(props: PlansClientProps) {
  return (
    <Suspense
      fallback={
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 py-16 text-center">
          <div className="inline-block animate-spin rounded-full h-10 w-10 border-4 border-[#EC1C24] border-t-transparent" />
        </main>
      }
    >
      <PlansClientInner {...props} />
    </Suspense>
  );
}
