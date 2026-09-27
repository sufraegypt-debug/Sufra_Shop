import { prisma } from "@/lib/db/prisma";
import {
  WalletTransactionType,
  WalletTransactionDirection,
  WalletTransactionStatus,
} from "@prisma/client";

export async function getOrCreateWalletAccount(userId: string) {
  let wallet = await prisma.walletAccount.findUnique({
    where: { userId },
  });

  if (!wallet) {
    wallet = await prisma.walletAccount.create({
      data: {
        userId,
        currency: "EGP",
      },
    });
  }

  return wallet;
}

export async function getWalletBalance(userId: string): Promise<number> {
  const wallet = await getOrCreateWalletAccount(userId);

  const credits = await prisma.walletTransaction.aggregate({
    where: {
      walletId: wallet.id,
      direction: WalletTransactionDirection.CREDIT,
      status: WalletTransactionStatus.COMPLETED,
    },
    _sum: {
      amount: true,
    },
  });

  const debits = await prisma.walletTransaction.aggregate({
    where: {
      walletId: wallet.id,
      direction: WalletTransactionDirection.DEBIT,
      status: WalletTransactionStatus.COMPLETED,
    },
    _sum: {
      amount: true,
    },
  });

  const totalCredit = credits._sum.amount ? Number(credits._sum.amount) : 0;
  const totalDebit = debits._sum.amount ? Number(debits._sum.amount) : 0;

  return totalCredit - totalDebit;
}

export interface CreateWalletTransactionInput {
  userId: string;
  amount: number;
  type: WalletTransactionType;
  direction: WalletTransactionDirection;
  status?: WalletTransactionStatus;
  referenceId?: string;
  description?: string;
  idempotencyKey?: string;
}

export async function createWalletTransaction(input: CreateWalletTransactionInput) {
  const {
    userId,
    amount,
    type,
    direction,
    status = WalletTransactionStatus.COMPLETED,
    referenceId,
    description,
    idempotencyKey,
  } = input;

  if (amount <= 0) {
    throw new Error("INVALID_AMOUNT");
  }

  // Handle idempotency check
  if (idempotencyKey) {
    const existing = await prisma.walletTransaction.findUnique({
      where: { idempotencyKey },
    });
    if (existing) {
      return existing;
    }
  }

  const wallet = await getOrCreateWalletAccount(userId);

  // If DEBIT, verify sufficient balance
  if (direction === WalletTransactionDirection.DEBIT && status === WalletTransactionStatus.COMPLETED) {
    const currentBalance = await getWalletBalance(userId);
    if (currentBalance < amount) {
      throw new Error("INSUFFICIENT_WALLET_BALANCE");
    }
  }

  return await prisma.walletTransaction.create({
    data: {
      walletId: wallet.id,
      amount,
      type,
      direction,
      status,
      referenceId,
      description,
      idempotencyKey,
    },
  });
}
