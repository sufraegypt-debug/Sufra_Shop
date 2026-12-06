import { prisma } from "@/lib/db/prisma";

export interface PricingIngredientInput {
  ingredientId: string;
  nameEn: string;
  nameAr: string;
  unitLabelEn: string;
  unitLabelAr: string;
  unitPricePiasters: number;
  defaultQuantity: number;
  minQuantity: number;
  maxQuantity: number;
  step: number;
  stockQuantity: number;
  isActive: boolean;
}

export interface ProductPricingConfig {
  basePricePiasters: number;
  discountType: "NONE" | "PERCENTAGE" | "FIXED";
  discountValue: number; // Percentage (0-100) or Fixed EGP decimal
  discountValuePiasters?: number;
  costPerUnitPiasters: number;
  packagingCostPiasters: number;
  ingredients: PricingIngredientInput[];
}

export interface ComputedIngredientLine {
  ingredientId: string;
  nameEn: string;
  nameAr: string;
  unitLabelEn: string;
  unitLabelAr: string;
  unitPricePiasters: number;
  defaultQuantity: number;
  minQuantity: number;
  maxQuantity: number;
  effectiveMaxQuantity: number;
  step: number;
  requestedQuantity: number;
  clampedQuantity: number;
  deltaPiasters: number;
  removed: boolean;
  disabled: boolean;
  disabledReasonEn: string | null;
  disabledReasonAr: string | null;
}

export interface PriceCalculationResult {
  basePricePiasters: number;
  ingredientsDeltaPiasters: number;
  preDiscountPiasters: number;
  discountPiasters: number;
  afterDiscountPiasters: number;
  optionModifierPiasters: number;
  promoAdjustmentPiasters: number;
  walletAdjustmentPiasters: number;
  finalUnitPiasters: number;
  finalUnitEgpExact: number;
  displayEgp: number;
  preDiscountDisplayEgp: number;
  costFloorPiasters: number;
  marginPercent: number | null;
  lowMarginWarning: boolean;
  belowCostBlocked: boolean;
  ingredientLines: ComputedIngredientLine[];
}

/**
 * Rounds integer piasters for display only, half-up, to 0.25 EGP (25 piasters) max granularity.
 */
export function roundHalfUpToQuarterEgp(piasters: number): number {
  const sign = piasters < 0 ? -1 : 1;
  const abs = Math.abs(Math.round(piasters));
  const quarters = Math.floor((abs * 2 + 25) / 50);
  return (sign * quarters * 25) / 100;
}

/**
 * Computes effective maximum quantity allowed for an ingredient on a product,
 * capped by available stock and snapped to valid step increments above min.
 */
export function computeEffectiveMax(
  configuredMax: number,
  stockQuantity: number,
  minQuantity: number,
  step: number
): number {
  const rawMax = Math.min(configuredMax, Math.max(0, stockQuantity));
  if (rawMax < minQuantity) {
    return minQuantity;
  }
  const safeStep = step > 0 ? step : 1;
  const stepsCount = Math.floor((rawMax - minQuantity + 1e-9) / safeStep);
  const snapped = minQuantity + stepsCount * safeStep;
  return Number(Math.max(minQuantity, snapped).toFixed(3));
}

export function clampToStepAndStock(
  requested: number | undefined,
  ing: PricingIngredientInput
): {
  clamped: number;
  effectiveMax: number;
  disabled: boolean;
  reasonEn: string | null;
  reasonAr: string | null;
} {
  const stockOut = !ing.isActive || ing.stockQuantity <= 0 || ing.stockQuantity < ing.minQuantity;
  const effectiveMax = stockOut
    ? ing.defaultQuantity
    : computeEffectiveMax(ing.maxQuantity, ing.stockQuantity, ing.minQuantity, ing.step);

  if (stockOut) {
    return {
      clamped: ing.defaultQuantity,
      effectiveMax: ing.defaultQuantity,
      disabled: true,
      reasonEn: "Out of stock",
      reasonAr: "خلص من المخزن",
    };
  }

  const rawTarget = requested !== undefined && Number.isFinite(requested) ? requested : ing.defaultQuantity;

  if (ing.minQuantity === 0 && rawTarget <= 0) {
    return {
      clamped: 0,
      effectiveMax,
      disabled: false,
      reasonEn: null,
      reasonAr: null,
    };
  }

  const safeStep = ing.step > 0 ? ing.step : 1;
  const clampedBounds = Math.min(effectiveMax, Math.max(ing.minQuantity, rawTarget));
  const steps = Math.round((clampedBounds - ing.minQuantity) / safeStep);
  const stepped = Math.min(effectiveMax, Math.max(ing.minQuantity, ing.minQuantity + steps * safeStep));

  return {
    clamped: Number(stepped.toFixed(3)),
    effectiveMax,
    disabled: false,
    reasonEn: null,
    reasonAr: null,
  };
}

/**
 * Pure server-side integer-piaster pricing formula:
 * 1. Base price + SUM((qty - defaultQty) * unitPrice)
 * 2. Percentage or fixed discount (never < 0)
 * 3. Optional option modifier + promo / wallet adjustments
 */
export function calculateConfiguredPrice(
  config: ProductPricingConfig,
  quantitiesByIngredientId: Record<string, number> = {},
  adjustments?: {
    optionModifierPiasters?: number;
    promoPiasters?: number;
    walletPiasters?: number;
  }
): PriceCalculationResult {
  const basePricePiasters = Math.max(0, Math.round(config.basePricePiasters));
  let ingredientsDeltaPiasters = 0;

  const ingredientLines: ComputedIngredientLine[] = config.ingredients.map((ing) => {
    const requestedRaw = quantitiesByIngredientId[ing.ingredientId];
    const requestedQuantity =
      requestedRaw !== undefined && Number.isFinite(requestedRaw) ? requestedRaw : ing.defaultQuantity;

    const { clamped, effectiveMax, disabled, reasonEn, reasonAr } = clampToStepAndStock(
      requestedRaw,
      ing
    );

    const deltaQty = clamped - ing.defaultQuantity;
    const deltaPiasters = disabled ? 0 : Math.round(deltaQty * ing.unitPricePiasters);
    ingredientsDeltaPiasters += deltaPiasters;

    return {
      ingredientId: ing.ingredientId,
      nameEn: ing.nameEn,
      nameAr: ing.nameAr,
      unitLabelEn: ing.unitLabelEn,
      unitLabelAr: ing.unitLabelAr,
      unitPricePiasters: ing.unitPricePiasters,
      defaultQuantity: ing.defaultQuantity,
      minQuantity: ing.minQuantity,
      maxQuantity: ing.maxQuantity,
      effectiveMaxQuantity: effectiveMax,
      step: ing.step > 0 ? ing.step : 1,
      requestedQuantity,
      clampedQuantity: clamped,
      deltaPiasters,
      removed: ing.minQuantity === 0 && clamped === 0,
      disabled,
      disabledReasonEn: reasonEn,
      disabledReasonAr: reasonAr,
    };
  });

  const preDiscountPiasters = Math.max(0, basePricePiasters + ingredientsDeltaPiasters);

  let discountPiasters = 0;
  if (config.discountType === "PERCENTAGE" && config.discountValue > 0) {
    discountPiasters = Math.round((preDiscountPiasters * config.discountValue) / 100);
  } else if (config.discountType === "FIXED") {
    const fixedPiasters =
      config.discountValuePiasters && config.discountValuePiasters > 0
        ? config.discountValuePiasters
        : Math.round(config.discountValue * 100);
    discountPiasters = Math.max(0, fixedPiasters);
  }

  const afterDiscountPiasters = Math.max(0, preDiscountPiasters - discountPiasters);
  const optionModifierPiasters = Math.round(adjustments?.optionModifierPiasters ?? 0);
  const promoAdjustmentPiasters = Math.max(0, Math.round(adjustments?.promoPiasters ?? 0));
  const walletAdjustmentPiasters = Math.max(0, Math.round(adjustments?.walletPiasters ?? 0));

  const finalUnitPiasters = Math.max(
    0,
    afterDiscountPiasters + optionModifierPiasters - promoAdjustmentPiasters - walletAdjustmentPiasters
  );

  const costFloorPiasters =
    Math.max(0, Math.round(config.costPerUnitPiasters)) +
    Math.max(0, Math.round(config.packagingCostPiasters));

  const marginPercent =
    finalUnitPiasters > 0 && costFloorPiasters > 0
      ? Number((((finalUnitPiasters - costFloorPiasters) / finalUnitPiasters) * 100).toFixed(2))
      : null;

  const belowCostBlocked = costFloorPiasters > 0 && afterDiscountPiasters < costFloorPiasters;
  const lowMarginWarning =
    marginPercent !== null && !belowCostBlocked && marginPercent < 20;

  return {
    basePricePiasters,
    ingredientsDeltaPiasters,
    preDiscountPiasters,
    discountPiasters,
    afterDiscountPiasters,
    optionModifierPiasters,
    promoAdjustmentPiasters,
    walletAdjustmentPiasters,
    finalUnitPiasters,
    finalUnitEgpExact: finalUnitPiasters / 100,
    displayEgp: roundHalfUpToQuarterEgp(finalUnitPiasters),
    preDiscountDisplayEgp: roundHalfUpToQuarterEgp(preDiscountPiasters),
    costFloorPiasters,
    marginPercent,
    lowMarginWarning,
    belowCostBlocked,
    ingredientLines,
  };
}

/**
 * Evaluates cheapest and highest valid combinations for a product configuration
 * to enforce cost-floor blocking, <20% margin warning, and list-view price range.
 */
export function evaluateProductPriceRangeAndGuardrails(config: ProductPricingConfig) {
  const minMap: Record<string, number> = {};
  const maxMap: Record<string, number> = {};

  for (const ing of config.ingredients) {
    minMap[ing.ingredientId] = ing.minQuantity;
    maxMap[ing.ingredientId] = ing.maxQuantity;
  }

  // Evaluate guardrails ignoring temporary out-of-stock so catalogue save blocks bad pricing permanently
  const unlimitedStockConfig: ProductPricingConfig = {
    ...config,
    ingredients: config.ingredients.map((i) => ({
      ...i,
      isActive: true,
      stockQuantity: Math.max(i.stockQuantity, i.maxQuantity, i.defaultQuantity, 1),
    })),
  };

  const atDefault = calculateConfiguredPrice(unlimitedStockConfig, {});
  const atMin = calculateConfiguredPrice(unlimitedStockConfig, minMap);
  const atMax = calculateConfiguredPrice(unlimitedStockConfig, maxMap);

  return {
    costFloorPiasters: atMin.costFloorPiasters,
    defaultPricePiasters: atDefault.afterDiscountPiasters,
    minPricePiasters: atMin.afterDiscountPiasters,
    maxPricePiasters: atMax.afterDiscountPiasters,
    minMarginPercent: atMin.marginPercent,
    defaultMarginPercent: atDefault.marginPercent,
    belowCostBlocked: atMin.belowCostBlocked,
    lowMarginWarning: atMin.lowMarginWarning,
  };
}

/**
 * Authoritative DB-backed price calculation for storefront & cart.
 * Detects and ignores client price tampering (> 0.01 EGP diff).
 */
export async function calculateServerProductPrice(params: {
  productId: string;
  quantities?: Record<string, number>;
  selectedOptions?: Array<{ groupId?: string; optionId?: string }>;
  clientSuppliedPriceEgp?: number;
}) {
  const product = await prisma.product.findUnique({
    where: { id: params.productId },
    include: {
      ingredients: {
        orderBy: [{ sortOrder: "asc" }, { id: "asc" }],
        include: { ingredient: true },
      },
      customizationGroups: {
        include: {
          group: {
            include: { options: true },
          },
        },
      },
    },
  });

  if (!product) {
    throw new Error("PRODUCT_NOT_FOUND");
  }

  // Validate selected customization options strictly from DB prices
  let optionModifierPiasters = 0;
  if (params.selectedOptions && params.selectedOptions.length > 0) {
    for (const sel of params.selectedOptions) {
      if (!sel.optionId) continue;
      for (const pcg of product.customizationGroups) {
        const found = pcg.group.options.find((opt) => opt.id === sel.optionId);
        if (found) {
          optionModifierPiasters += Math.round(Number(found.priceModifier) * 100);
        }
      }
    }
  }

  const basePiasters =
    product.basePricePiasters > 0
      ? product.basePricePiasters
      : Math.round(Number(product.basePrice) * 100);

  const config: ProductPricingConfig = {
    basePricePiasters: basePiasters,
    discountType: product.discountType,
    discountValue: Number(product.discountValue),
    discountValuePiasters: product.discountValuePiasters,
    costPerUnitPiasters: product.costPerUnitPiasters,
    packagingCostPiasters: product.packagingCostPiasters,
    ingredients: product.ingredients.map((pi) => ({
      ingredientId: pi.ingredientId,
      nameEn: pi.ingredient.nameEn || pi.ingredient.name,
      nameAr: pi.ingredient.nameAr || pi.ingredient.name,
      unitLabelEn: pi.ingredient.unitLabelEn || pi.unit || pi.ingredient.unit,
      unitLabelAr: pi.ingredient.unitLabelAr || pi.ingredient.unit,
      unitPricePiasters: pi.ingredient.unitPricePiasters,
      defaultQuantity: Number(pi.defaultQuantity),
      minQuantity: Number(pi.minQuantity),
      maxQuantity: Number(pi.maxQuantity),
      step: Number(pi.step) || 1,
      stockQuantity: Number(pi.ingredient.stockQuantity),
      isActive: pi.ingredient.isActive && pi.ingredient.status === "ACTIVE",
    })),
  };

  const result = calculateConfiguredPrice(config, params.quantities || {}, {
    optionModifierPiasters,
  });

  const priceTampered =
    params.clientSuppliedPriceEgp !== undefined &&
    Math.abs(params.clientSuppliedPriceEgp - result.finalUnitEgpExact) > 0.01;

  return {
    productId: product.id,
    productNameEn: product.nameEn || product.name,
    productNameAr: product.nameAr || product.name,
    priceTampered,
    ...result,
  };
}
