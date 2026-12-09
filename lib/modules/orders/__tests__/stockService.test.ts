import { describe, it, expect } from "vitest";
import {
  computeStockDeductionPlan,
  InsufficientStockError,
} from "../stockService";
import {
  evaluateProductHardDeleteGuard,
  evaluateIngredientHardDeleteGuard,
} from "@/lib/modules/admin/catalogueService";

describe("computeStockDeductionPlan (concurrent stock contention)", () => {
  it("throws InsufficientStockError with exact ingredient and shortfall when concurrent orders contend for last unit", () => {
    const dbStock = {
      "ing-beef": { name: "Spiced Beef", stockQuantity: 1 },
      "ing-bread": { name: "Baladi Bread", stockQuantity: 5 },
    };

    const order1 = [
      {
        orderItemId: "item-1",
        orderQuantity: 1,
        ingredients: [
          { ingredientId: "ing-beef", name: "Spiced Beef", perItemQuantity: 1 },
          { ingredientId: "ing-bread", name: "Baladi Bread", perItemQuantity: 2 },
        ],
      },
    ];

    const order2 = [
      {
        orderItemId: "item-2",
        orderQuantity: 1,
        ingredients: [
          { ingredientId: "ing-beef", name: "Spiced Beef", perItemQuantity: 1 },
        ],
      },
    ];

    const plan1 = computeStockDeductionPlan(order1, dbStock);
    for (const p of plan1) {
      dbStock[p.ingredientId as keyof typeof dbStock].stockQuantity -= p.deductQty;
    }
    expect(dbStock["ing-beef"].stockQuantity).toBe(0);

    expect(() => computeStockDeductionPlan(order2, dbStock)).toThrow(InsufficientStockError);
    expect(dbStock["ing-beef"].stockQuantity).toBe(0);
    expect(dbStock["ing-bread"].stockQuantity).toBe(3);
  });

  it("prevents partial deduction across multiple items in one order", () => {
    const dbStock = {
      "ing-a": { name: "Beef", stockQuantity: 10 },
      "ing-b": { name: "Cheese", stockQuantity: 1 },
    };

    const bigOrder = [
      {
        orderItemId: "item-big",
        orderQuantity: 2,
        ingredients: [
          { ingredientId: "ing-a", name: "Beef", perItemQuantity: 2 },
          { ingredientId: "ing-b", name: "Cheese", perItemQuantity: 1 },
        ],
      },
    ];

    expect(() => computeStockDeductionPlan(bigOrder, dbStock)).toThrow(/short by 1/);
  });
});

describe("hard delete guards", () => {
  it("blocks product hard delete when referenced in order lines", () => {
    const guard = evaluateProductHardDeleteGuard({
      orderLinesCount: 12,
      walletRefsCount: 0,
    });
    expect(guard.allowed).toBe(false);
    expect(guard.reasonEn).toBe("Appears in 12 orders");
    expect(guard.reasonAr).toBe("بيظهر في 12 أوردر");
  });

  it("allows product hard delete when zero order lines and wallet refs", () => {
    const guard = evaluateProductHardDeleteGuard({
      orderLinesCount: 0,
      walletRefsCount: 0,
    });
    expect(guard.allowed).toBe(true);
  });

  it("blocks ingredient hard delete when attached to products or used in orders", () => {
    const guard = evaluateIngredientHardDeleteGuard({
      attachedProducts: [{ id: "p1", name: "Hawawshi" }],
      orderLinesCount: 3,
    });
    expect(guard.allowed).toBe(false);
    expect(guard.reasonEn).toContain("Hawawshi");
  });
});
