import { StockMovementReason, type Prisma } from "@prisma/client";

export class InsufficientStockError extends Error {
  public readonly ingredientId: string;
  public readonly ingredientName: string;
  public readonly required: number;
  public readonly available: number;
  public readonly shortfall: number;

  constructor(params: {
    ingredientId: string;
    ingredientName: string;
    required: number;
    available: number;
  }) {
    const shortfall = Number((params.required - params.available).toFixed(3));
    super(
      `OUT_OF_STOCK:${params.ingredientName} (need ${params.required}, available ${params.available}, short by ${shortfall})`
    );
    this.name = "InsufficientStockError";
    this.ingredientId = params.ingredientId;
    this.ingredientName = params.ingredientName;
    this.required = params.required;
    this.available = params.available;
    this.shortfall = shortfall;
  }
}

export interface SnapshotIngredientLine {
  ingredientId: string;
  nameEn: string;
  nameAr: string | null;
  quantity: number;
  defaultQuantity: number;
  unitPricePiasters: number;
  unitLabelEn: string;
  unitLabelAr: string | null;
}

export interface OrderLineStockInput {
  orderItemId: string;
  orderQuantity: number;
  ingredients: Array<{
    ingredientId: string;
    name: string;
    perItemQuantity: number;
  }>;
}

/**
 * Pure conflict/shortfall validator used both inside DB transactions and unit tests.
 */
export function computeStockDeductionPlan(
  lines: OrderLineStockInput[],
  lockedBalances: Record<string, { name: string; stockQuantity: number }>
): Array<{
  orderItemId: string;
  ingredientId: string;
  deductQty: number;
  idempotencyKey: string;
}> {
  const totalsNeeded: Record<string, number> = {};
  const plan: Array<{
    orderItemId: string;
    ingredientId: string;
    deductQty: number;
    idempotencyKey: string;
  }> = [];

  for (const line of lines) {
    for (const ing of line.ingredients) {
      const deductQty = Number((ing.perItemQuantity * line.orderQuantity).toFixed(3));
      if (deductQty <= 0) continue;
      totalsNeeded[ing.ingredientId] = Number(
        ((totalsNeeded[ing.ingredientId] || 0) + deductQty).toFixed(3)
      );
      plan.push({
        orderItemId: line.orderItemId,
        ingredientId: ing.ingredientId,
        deductQty,
        idempotencyKey: `deduct:${line.orderItemId}:${ing.ingredientId}`,
      });
    }
  }

  for (const ingredientId of Object.keys(totalsNeeded).sort()) {
    const required = totalsNeeded[ingredientId];
    const row = lockedBalances[ingredientId];
    const available = row ? row.stockQuantity : 0;
    const name = row?.name || ingredientId;

    if (available < required) {
      throw new InsufficientStockError({
        ingredientId,
        ingredientName: name,
        required,
        available,
      });
    }
  }

  return plan;
}

/**
 * Acquires PostgreSQL FOR UPDATE row locks in deterministic ID order, verifies zero shortfall
 * across the entire order, deducts stock atomically, and writes idempotent StockMovement rows.
 */
export async function deductOrderStockTransactional(
  tx: Prisma.TransactionClient,
  orderId: string,
  lines: OrderLineStockInput[],
  adminUserId?: string | null
) {
  const uniqueIds = Array.from(
    new Set(lines.flatMap((l) => l.ingredients.map((i) => i.ingredientId)))
  ).sort();

  if (uniqueIds.length === 0) {
    await tx.order.update({
      where: { id: orderId },
      data: { stockDeductedAt: new Date() },
    });
    return;
  }

  const lockedRows = await tx.$queryRaw<
    Array<{ id: string; name: string; stockQuantity: Prisma.Decimal }>
  >`
    SELECT "id", "name", "stockQuantity"
    FROM "Ingredient"
    WHERE "id" = ANY(${uniqueIds}::text[])
    ORDER BY "id" ASC
    FOR UPDATE
  `;

  const lockedMap: Record<string, { name: string; stockQuantity: number }> = {};
  for (const row of lockedRows) {
    lockedMap[row.id] = {
      name: row.name,
      stockQuantity: Number(row.stockQuantity),
    };
  }

  const plan = computeStockDeductionPlan(lines, lockedMap);
  const existingKeys = new Set(
    (
      await tx.stockMovement.findMany({
        where: { idempotencyKey: { in: plan.map((p) => p.idempotencyKey) } },
        select: { idempotencyKey: true },
      })
    )
      .map((m) => m.idempotencyKey)
      .filter((k): k is string => Boolean(k))
  );

  // Filter to non-deducted lines and re-verify net remaining requirement
  const pendingPlan = plan.filter((p) => !existingKeys.has(p.idempotencyKey));
  if (pendingPlan.length === 0) return;

  for (const entry of pendingPlan) {
    const current = lockedMap[entry.ingredientId].stockQuantity;
    const nextBalance = Number((current - entry.deductQty).toFixed(3));
    if (nextBalance < 0) {
      throw new InsufficientStockError({
        ingredientId: entry.ingredientId,
        ingredientName: lockedMap[entry.ingredientId].name,
        required: entry.deductQty,
        available: current,
      });
    }
    const deduction = await tx.ingredient.updateMany({
      where: {
        id: entry.ingredientId,
        stockQuantity: { gte: entry.deductQty },
      },
      data: { stockQuantity: { decrement: entry.deductQty } },
    });

    if (deduction.count !== 1) {
      throw new InsufficientStockError({
        ingredientId: entry.ingredientId,
        ingredientName: lockedMap[entry.ingredientId].name,
        required: entry.deductQty,
        available: current,
      });
    }

    lockedMap[entry.ingredientId].stockQuantity = nextBalance;

    await tx.stockMovement.create({
      data: {
        ingredientId: entry.ingredientId,
        orderId,
        orderItemId: entry.orderItemId,
        delta: -entry.deductQty,
        balanceAfter: nextBalance,
        reason: StockMovementReason.ORDER_CONFIRM,
        note: `Order confirmation stock deduction`,
        adminUserId: adminUserId || null,
        idempotencyKey: entry.idempotencyKey,
      },
    });
  }

  await tx.order.update({
    where: { id: orderId },
    data: { stockDeductedAt: new Date() },
  });
}

/**
 * Releases previously deducted stock when an order is cancelled or refunded (idempotent per order line ingredient).
 */
export async function releaseOrderStockTransactional(
  tx: Prisma.TransactionClient,
  orderId: string,
  reason: "ORDER_CANCEL_RELEASE" | "ORDER_REFUND_RELEASE",
  adminUserId?: string | null
) {
  const deductions = await tx.stockMovement.findMany({
    where: {
      orderId,
      reason: StockMovementReason.ORDER_CONFIRM,
    },
    orderBy: { ingredientId: "asc" },
  });

  if (deductions.length === 0) return;

  const uniqueIds = Array.from(new Set(deductions.map((d) => d.ingredientId))).sort();
  const lockedRows = await tx.$queryRaw<
    Array<{ id: string; stockQuantity: Prisma.Decimal }>
  >`
    SELECT "id", "stockQuantity"
    FROM "Ingredient"
    WHERE "id" = ANY(${uniqueIds}::text[])
    ORDER BY "id" ASC
    FOR UPDATE
  `;
  const balanceMap: Record<string, number> = {};
  for (const r of lockedRows) {
    balanceMap[r.id] = Number(r.stockQuantity);
  }

  const releaseKeys = deductions.map(
    (d) => `release:${d.orderItemId || d.id}:${d.ingredientId}`
  );
  const existingReleases = new Set(
    (
      await tx.stockMovement.findMany({
        where: { idempotencyKey: { in: releaseKeys } },
        select: { idempotencyKey: true },
      })
    )
      .map((m) => m.idempotencyKey)
      .filter((k): k is string => Boolean(k))
  );

  for (let i = 0; i < deductions.length; i++) {
    const d = deductions[i];
    const relKey = releaseKeys[i];
    if (existingReleases.has(relKey)) continue;

    const addBack = Math.abs(Number(d.delta));
    const nextBalance = Number(((balanceMap[d.ingredientId] || 0) + addBack).toFixed(3));
    balanceMap[d.ingredientId] = nextBalance;

    await tx.ingredient.update({
      where: { id: d.ingredientId },
      data: { stockQuantity: nextBalance },
    });

    await tx.stockMovement.create({
      data: {
        ingredientId: d.ingredientId,
        orderId,
        orderItemId: d.orderItemId,
        delta: addBack,
        balanceAfter: nextBalance,
        reason: reason as StockMovementReason,
        note: `Stock released due to ${reason}`,
        adminUserId: adminUserId || null,
        idempotencyKey: relKey,
      },
    });
  }

  await tx.order.update({
    where: { id: orderId },
    data: { stockReleasedAt: new Date() },
  });
}
