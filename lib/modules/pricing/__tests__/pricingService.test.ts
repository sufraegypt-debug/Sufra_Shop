import { describe, it, expect } from "vitest";
import {
  calculateConfiguredPrice,
  evaluateProductPriceRangeAndGuardrails,
  roundHalfUpToQuarterEgp,
  type ProductPricingConfig,
} from "../pricingService";

const baseConfig: ProductPricingConfig = {
  basePricePiasters: 10000, // 100.00 EGP
  discountType: "NONE",
  discountValue: 0,
  costPerUnitPiasters: 6000, // 60.00 EGP
  packagingCostPiasters: 500, // 5.00 EGP (total cost floor = 65.00 EGP)
  ingredients: [
    {
      ingredientId: "ing-beef",
      nameEn: "Spiced Beef",
      nameAr: "لحم متبل",
      unitLabelEn: "g",
      unitLabelAr: "جم",
      unitPricePiasters: 500, // +5 EGP per 1 step (or unit)
      defaultQuantity: 2,
      minQuantity: 1,
      maxQuantity: 4,
      step: 1,
      stockQuantity: 10,
      isActive: true,
    },
    {
      ingredientId: "ing-cheese",
      nameEn: "Mozzarella",
      nameAr: "موتزاريلا",
      unitLabelEn: "pcs",
      unitLabelAr: "قطعة",
      unitPricePiasters: 800, // +8 EGP per piece
      defaultQuantity: 1,
      minQuantity: 0,
      maxQuantity: 3,
      step: 1,
      stockQuantity: 5,
      isActive: true,
    },
  ],
};

describe("roundHalfUpToQuarterEgp", () => {
  it("rounds exact piasters half-up to 0.25 EGP increments", () => {
    expect(roundHalfUpToQuarterEgp(9000)).toBe(90);
    expect(roundHalfUpToQuarterEgp(9012)).toBe(90);
    expect(roundHalfUpToQuarterEgp(9013)).toBe(90.25);
    expect(roundHalfUpToQuarterEgp(9037)).toBe(90.25);
    expect(roundHalfUpToQuarterEgp(9038)).toBe(90.5);
  });
});

describe("calculateConfiguredPrice", () => {
  it("keeps exact shelf price at default ingredient quantities", () => {
    const res = calculateConfiguredPrice(baseConfig, {});
    expect(res.finalUnitPiasters).toBe(10000);
    expect(res.ingredientsDeltaPiasters).toBe(0);
    expect(res.displayEgp).toBe(100);
  });

  it("computes positive and negative deltas accurately in integer piasters", () => {
    // Beef: 4 - 2 = +2 * 500 = +1000; Cheese removed (0 - 1 = -1 * 800 = -800) => +200 piasters
    const res = calculateConfiguredPrice(baseConfig, {
      "ing-beef": 4,
      "ing-cheese": 0,
    });
    expect(res.ingredientsDeltaPiasters).toBe(200);
    expect(res.finalUnitPiasters).toBe(10200);
    expect(res.ingredientLines[1].removed).toBe(true);
  });

  it("applies percentage discount after ingredient deltas and never goes below zero on fixed discount", () => {
    const percentRes = calculateConfiguredPrice(
      { ...baseConfig, discountType: "PERCENTAGE", discountValue: 10 },
      { "ing-beef": 4 } // 10000 + 1000 = 11000 -> -10% = 9900
    );
    expect(percentRes.preDiscountPiasters).toBe(11000);
    expect(percentRes.discountPiasters).toBe(1100);
    expect(percentRes.finalUnitPiasters).toBe(9900);

    const fixedFloorRes = calculateConfiguredPrice(
      { ...baseConfig, discountType: "FIXED", discountValue: 500 },
      {}
    );
    expect(fixedFloorRes.finalUnitPiasters).toBe(0);
  });

  it("clamps requested quantity to stock and disables when stock is zero", () => {
    const lowStockConfig: ProductPricingConfig = {
      ...baseConfig,
      ingredients: [
        { ...baseConfig.ingredients[0], stockQuantity: 2 },
        { ...baseConfig.ingredients[1], stockQuantity: 0 },
      ],
    };

    const res = calculateConfiguredPrice(lowStockConfig, {
      "ing-beef": 4, // should clamp to stock 2
      "ing-cheese": 3, // out of stock -> disabled, delta 0
    });

    expect(res.ingredientLines[0].clampedQuantity).toBe(2);
    expect(res.ingredientLines[0].effectiveMaxQuantity).toBe(2);
    expect(res.ingredientLines[1].disabled).toBe(true);
    expect(res.ingredientLines[1].deltaPiasters).toBe(0);
  });
});

describe("evaluateProductPriceRangeAndGuardrails", () => {
  it("blocks when cheapest combination sells below cost floor and warns when margin < 20%", () => {
    const belowCost = evaluateProductPriceRangeAndGuardrails({
      ...baseConfig,
      basePricePiasters: 7000, // at min beef (1 => -500) & min cheese (0 => -800) => 5700 < cost floor 6500
    });
    expect(belowCost.minPricePiasters).toBe(5700);
    expect(belowCost.belowCostBlocked).toBe(true);

    const lowMargin = evaluateProductPriceRangeAndGuardrails({
      ...baseConfig,
      basePricePiasters: 8500, // min combo = 8500 - 1300 = 7200; cost = 6500 -> margin ~9.72% (< 20%)
    });
    expect(lowMargin.belowCostBlocked).toBe(false);
    expect(lowMargin.lowMarginWarning).toBe(true);
  });
});
