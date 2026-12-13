export interface WalletTransactionItem {
  id: string;
  type: "TOP_UP" | "ORDER_PAYMENT" | "REFUND" | "PROMO_CREDIT";
  direction: "CREDIT" | "DEBIT";
  amount: number;
  description: string;
  createdAt: string;
}

export interface WalletInstallment {
  id: string;
  label: string;
  amount: number;
  dueDate: string;
  status: "paid" | "next" | "upcoming";
}

export interface WalletBalancePoint {
  date: string;
  balance: number;
}

export interface WalletSummary {
  customerName: string;
  currency: "EGP";
  balance: number;
  nextDeduction: { amount: number; date: string } | null;
  totalInstallmentPlan: number;
  paidInstallments: number;
  installments: WalletInstallment[];
  transactions: WalletTransactionItem[];
  balanceHistory: WalletBalancePoint[];
}

/**
 * Static demo figures displayed on /ar/wallet and /en/wallet prior to live wallet launch.
 * Matches Prisma WalletTransactionType / WalletTransactionDirection enums so a real endpoint
 * can replace this module cleanly without changing the UI.
 */
export const WALLET_DEMO_DATA: WalletSummary = {
  customerName: "Karim El-Sayed",
  currency: "EGP",
  balance: 1850,
  nextDeduction: {
    amount: 350,
    date: "2026-12-20",
  },
  totalInstallmentPlan: 1400,
  paidInstallments: 700,
  installments: [
    {
      id: "inst-1",
      label: "Week 1",
      amount: 350,
      dueDate: "2026-12-06",
      status: "paid",
    },
    {
      id: "inst-2",
      label: "Week 2",
      amount: 350,
      dueDate: "2026-12-13",
      status: "paid",
    },
    {
      id: "inst-3",
      label: "Week 3",
      amount: 350,
      dueDate: "2026-12-20",
      status: "next",
    },
    {
      id: "inst-4",
      label: "Week 4",
      amount: 350,
      dueDate: "2026-12-27",
      status: "upcoming",
    },
  ],
  transactions: [
    {
      id: "tx-1",
      type: "TOP_UP",
      direction: "CREDIT",
      amount: 700,
      description: "Wallet top-up via InstaPay",
      createdAt: "2026-12-13T10:15:00.000Z",
    },
    {
      id: "tx-2",
      type: "ORDER_PAYMENT",
      direction: "DEBIT",
      amount: 350,
      description: "Weekly box installment — Week 2",
      createdAt: "2026-12-12T16:30:00.000Z",
    },
    {
      id: "tx-3",
      type: "PROMO_CREDIT",
      direction: "CREDIT",
      amount: 150,
      description: "Welcome bonus credit",
      createdAt: "2026-12-10T12:00:00.000Z",
    },
    {
      id: "tx-4",
      type: "REFUND",
      direction: "CREDIT",
      amount: 95,
      description: "Missing produce adjustment refund",
      createdAt: "2026-12-08T18:45:00.000Z",
    },
    {
      id: "tx-5",
      type: "ORDER_PAYMENT",
      direction: "DEBIT",
      amount: 350,
      description: "Weekly box installment — Week 1",
      createdAt: "2026-12-06T14:20:00.000Z",
    },
    {
      id: "tx-6",
      type: "TOP_UP",
      direction: "CREDIT",
      amount: 800,
      description: "Wallet top-up via Debit Card",
      createdAt: "2026-12-02T09:10:00.000Z",
    },
    {
      id: "tx-7",
      type: "PROMO_CREDIT",
      direction: "CREDIT",
      amount: 200,
      description: "Referral reward credit",
      createdAt: "2026-11-26T15:05:00.000Z",
    },
    {
      id: "tx-8",
      type: "TOP_UP",
      direction: "CREDIT",
      amount: 605,
      description: "Initial Sufra Wallet deposit",
      createdAt: "2026-11-18T11:30:00.000Z",
    },
  ],
  balanceHistory: [
    { date: "2026-10-25", balance: 450 },
    { date: "2026-11-01", balance: 620 },
    { date: "2026-11-08", balance: 790 },
    { date: "2026-11-15", balance: 980 },
    { date: "2026-11-22", balance: 1240 },
    { date: "2026-11-29", balance: 1480 },
    { date: "2026-12-06", balance: 1650 },
    { date: "2026-12-13", balance: 1850 },
  ],
};
