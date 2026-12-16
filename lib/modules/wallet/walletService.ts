import { prisma } from "@/lib/db/prisma";
import {
  Prisma,
  WalletApplicationStatus,
  WalletStatus,
  WalletTransactionDirection,
  WalletTransactionStatus,
  WalletTransactionType,
} from "@prisma/client";

export type NationalIdInvalidReason = "LENGTH" | "CENTURY" | "DATE" | "GOVERNORATE";

export type ParsedNationalIdResult =
  | { valid: true; dateOfBirth: Date; governorateCode: string }
  | { valid: false; reason: NationalIdInvalidReason };

/**
 * Parses and validates a 14-digit Egyptian National ID.
 * Extracts the birth date and 2-digit governorate code without relying on the unreliable check digit.
 */
export function parseEgyptianNationalId(raw: string): ParsedNationalIdResult {
  const cleaned = String(raw || "").replace(/[\s-]/g, "");
  if (!/^\d{14}$/.test(cleaned)) {
    return { valid: false, reason: "LENGTH" };
  }

  const centuryDigit = cleaned[0];
  if (centuryDigit !== "2" && centuryDigit !== "3") {
    return { valid: false, reason: "CENTURY" };
  }

  const yearBase = centuryDigit === "2" ? 1900 : 2000;
  const yy = Number(cleaned.slice(1, 3));
  const mm = Number(cleaned.slice(3, 5));
  const dd = Number(cleaned.slice(5, 7));

  if (mm < 1 || mm > 12 || dd < 1 || dd > 31) {
    return { valid: false, reason: "DATE" };
  }

  const fullYear = yearBase + yy;
  const dob = new Date(Date.UTC(fullYear, mm - 1, dd));
  if (
    dob.getUTCFullYear() !== fullYear ||
    dob.getUTCMonth() !== mm - 1 ||
    dob.getUTCDate() !== dd
  ) {
    return { valid: false, reason: "DATE" };
  }

  const governorateCode = cleaned.slice(7, 9);
  const govNum = Number(governorateCode);
  const isValidGov = (govNum >= 1 && govNum <= 35) || govNum === 88;
  if (!isValidGov) {
    return { valid: false, reason: "GOVERNORATE" };
  }

  return {
    valid: true,
    dateOfBirth: dob,
    governorateCode,
  };
}

/**
 * Derives wallet balance from completed CREDIT and DEBIT transactions.
 * Ignores non-COMPLETED rows and clamps at 0.
 */
export function computeBalance(
  transactions: Array<{
    amount: number;
    direction: "CREDIT" | "DEBIT";
    status: string;
  }>
): number {
  let netPiasters = 0;
  for (const tx of transactions) {
    if (tx.status !== "COMPLETED") continue;
    const amt = Number(tx.amount);
    if (!Number.isFinite(amt) || amt <= 0) continue;
    const piasters = Math.round(amt * 100);
    if (tx.direction === "CREDIT") {
      netPiasters += piasters;
    } else if (tx.direction === "DEBIT") {
      netPiasters -= piasters;
    }
  }
  return Math.max(0, netPiasters / 100);
}

/**
 * Verifies whether a wallet balance can cover a positive debit amount.
 */
export function canDebit(balance: number, amount: number): boolean {
  return (
    Number.isFinite(balance) &&
    Number.isFinite(amount) &&
    amount > 0 &&
    Math.round(balance * 100) >= Math.round(amount * 100)
  );
}

export interface WalletStatePayload {
  hasWallet: boolean;
  wallet: {
    id: string;
    status: WalletStatus;
    currency: string;
    balance: number;
    activatedAt: string | null;
  } | null;
  application: {
    status: WalletApplicationStatus;
    submittedAt: string;
    rejectionReason: string | null;
  } | null;
  transactions: Array<{
    id: string;
    type: WalletTransactionType;
    direction: "CREDIT" | "DEBIT";
    amount: number;
    description: string | null;
    createdAt: string;
  }>;
}

async function computeWalletBalanceTx(
  client: Prisma.TransactionClient | typeof prisma,
  walletId: string
): Promise<number> {
  const [credits, debits] = await Promise.all([
    client.walletTransaction.aggregate({
      where: {
        walletId,
        direction: WalletTransactionDirection.CREDIT,
        status: WalletTransactionStatus.COMPLETED,
      },
      _sum: { amount: true },
    }),
    client.walletTransaction.aggregate({
      where: {
        walletId,
        direction: WalletTransactionDirection.DEBIT,
        status: WalletTransactionStatus.COMPLETED,
      },
      _sum: { amount: true },
    }),
  ]);

  const creditPiasters = credits._sum.amount
    ? Math.round(Number(credits._sum.amount) * 100)
    : 0;
  const debitPiasters = debits._sum.amount
    ? Math.round(Number(debits._sum.amount) * 100)
    : 0;

  return Math.max(0, (creditPiasters - debitPiasters) / 100);
}

/**
 * Loads the customer's authoritative wallet state, latest application, and up to 50 transactions.
 * Never creates a wallet implicitly and never fabricates a balance or transaction row.
 */
export async function getWalletState(userId: string): Promise<WalletStatePayload> {
  const [wallet, latestApp] = await Promise.all([
    prisma.walletAccount.findUnique({
      where: { userId },
      include: {
        transactions: {
          orderBy: { createdAt: "desc" },
          take: 50,
        },
      },
    }),
    prisma.walletApplication.findFirst({
      where: { userId },
      orderBy: { submittedAt: "desc" },
      select: {
        status: true,
        submittedAt: true,
        rejectionReason: true,
      },
    }),
  ]);

  const application = latestApp
    ? {
        status: latestApp.status,
        submittedAt: latestApp.submittedAt.toISOString(),
        rejectionReason: latestApp.rejectionReason ?? null,
      }
    : null;

  if (!wallet) {
    return {
      hasWallet: false,
      wallet: null,
      application,
      transactions: [],
    };
  }

  const balance = await computeWalletBalanceTx(prisma, wallet.id);

  return {
    hasWallet: true,
    wallet: {
      id: wallet.id,
      status: wallet.status,
      currency: wallet.currency,
      balance,
      activatedAt: wallet.activatedAt ? wallet.activatedAt.toISOString() : null,
    },
    application,
    transactions: wallet.transactions.map((tx) => ({
      id: tx.id,
      type: tx.type,
      direction: tx.direction,
      amount: Number(tx.amount),
      description: tx.description ?? null,
      createdAt: tx.createdAt.toISOString(),
    })),
  };
}

/**
 * Atomically locks the customer's WalletAccount row (FOR UPDATE), verifies ACTIVE status and balance,
 * enforces idempotency, and records a COMPLETED debit inside the caller's transaction.
 */
export async function debitWalletTx(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    amount: number;
    description: string;
    referenceId: string;
    idempotencyKey: string;
  }
): Promise<{ transactionId: string; balanceAfter: number }> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("INVALID_AMOUNT");
  }

  const rows = await tx.$queryRaw<Array<{ id: string; status: string }>>`
    SELECT "id", "status"::text AS "status"
    FROM "WalletAccount"
    WHERE "userId" = ${input.userId}
    FOR UPDATE
  `;

  const walletRow = rows[0];
  if (!walletRow || walletRow.status !== WalletStatus.ACTIVE) {
    throw new Error("WALLET_NOT_ACTIVE");
  }

  const existing = await tx.walletTransaction.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    const currentBalance = await computeWalletBalanceTx(tx, walletRow.id);
    return {
      transactionId: existing.id,
      balanceAfter: currentBalance,
    };
  }

  const balanceBefore = await computeWalletBalanceTx(tx, walletRow.id);
  if (!canDebit(balanceBefore, input.amount)) {
    throw new Error("INSUFFICIENT_WALLET_BALANCE");
  }

  const created = await tx.walletTransaction.create({
    data: {
      walletId: walletRow.id,
      amount: input.amount,
      type: WalletTransactionType.ORDER_PAYMENT,
      direction: WalletTransactionDirection.DEBIT,
      status: WalletTransactionStatus.COMPLETED,
      referenceId: input.referenceId,
      description: input.description,
      idempotencyKey: input.idempotencyKey,
    },
  });

  const balanceAfter = Math.max(
    0,
    (Math.round(balanceBefore * 100) - Math.round(input.amount * 100)) / 100
  );

  return {
    transactionId: created.id,
    balanceAfter,
  };
}

/**
 * Atomically locks the customer's WalletAccount row (FOR UPDATE) and credits the wallet
 * inside the caller's transaction with idempotency protection.
 */
export async function creditWalletTx(
  tx: Prisma.TransactionClient,
  input: {
    userId: string;
    amount: number;
    description: string;
    referenceId: string;
    idempotencyKey: string;
    type?: WalletTransactionType;
  }
): Promise<{ transactionId: string; balanceAfter: number }> {
  if (!Number.isFinite(input.amount) || input.amount <= 0) {
    throw new Error("INVALID_AMOUNT");
  }

  const rows = await tx.$queryRaw<Array<{ id: string; status: string }>>`
    SELECT "id", "status"::text AS "status"
    FROM "WalletAccount"
    WHERE "userId" = ${input.userId}
    FOR UPDATE
  `;

  const walletRow = rows[0];
  if (!walletRow || walletRow.status !== WalletStatus.ACTIVE) {
    throw new Error("WALLET_NOT_ACTIVE");
  }

  const existing = await tx.walletTransaction.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    const currentBalance = await computeWalletBalanceTx(tx, walletRow.id);
    return {
      transactionId: existing.id,
      balanceAfter: currentBalance,
    };
  }

  const balanceBefore = await computeWalletBalanceTx(tx, walletRow.id);

  const created = await tx.walletTransaction.create({
    data: {
      walletId: walletRow.id,
      amount: input.amount,
      type: input.type || WalletTransactionType.REFUND,
      direction: WalletTransactionDirection.CREDIT,
      status: WalletTransactionStatus.COMPLETED,
      referenceId: input.referenceId,
      description: input.description,
      idempotencyKey: input.idempotencyKey,
    },
  });

  const balanceAfter =
    (Math.round(balanceBefore * 100) + Math.round(input.amount * 100)) / 100;

  return {
    transactionId: created.id,
    balanceAfter,
  };
}
