"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import {
  motion,
  animate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Sparkles,
  CalendarClock,
} from "lucide-react";
import ComingSoonModal, {
  type ComingSoonDictionary,
} from "@/app/_Components/ComingSoonModal";
import {
  WALLET_DEMO_DATA,
  type WalletTransactionItem,
} from "@/lib/config/walletDemo";
import type { Locale } from "@/lib/i18n.shared";

interface WalletClientProps {
  locale: Locale;
  dict: Record<string, string>;
  comingSoonDict?: ComingSoonDictionary;
}

/* ── Flat Red & Yellow Inline Illustrations (Section 4.3) ────────────────── */

function WithdrawIllustration() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-12 h-12 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      {/* Banknote emerging upward */}
      <rect
        x="18"
        y="8"
        width="28"
        height="20"
        rx="4"
        fill="var(--sufra-yellow)"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <path
        d="M32 23V12M32 12L27 17M32 12L37 17"
        stroke="#111111"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Wallet body */}
      <rect
        x="10"
        y="24"
        width="44"
        height="30"
        rx="7"
        fill="var(--sufra-red)"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <rect
        x="38"
        y="34"
        width="16"
        height="10"
        rx="5"
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth="2"
      />
      <circle cx="44" cy="39" r="2.2" fill="#111111" />
    </svg>
  );
}

function TopUpIllustration() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-12 h-12 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      {/* Banknote sliding into wallet */}
      <rect
        x="18"
        y="7"
        width="28"
        height="20"
        rx="4"
        fill="var(--sufra-yellow)"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <path
        d="M32 11V22M32 22L27 17M32 22L37 17"
        stroke="#111111"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Wallet body */}
      <rect
        x="10"
        y="24"
        width="44"
        height="30"
        rx="7"
        fill="var(--sufra-red)"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <rect
        x="38"
        y="34"
        width="16"
        height="10"
        rx="5"
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth="2"
      />
      <circle cx="44" cy="39" r="2.2" fill="#111111" />
    </svg>
  );
}

function PayInstallmentIllustration() {
  return (
    <svg
      viewBox="0 0 64 64"
      className="w-12 h-12 shrink-0"
      fill="none"
      aria-hidden="true"
    >
      {/* Schedule receipt card */}
      <rect
        x="10"
        y="12"
        width="34"
        height="40"
        rx="6"
        fill="#FFFFFF"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <rect
        x="10"
        y="12"
        width="34"
        height="11"
        rx="4"
        fill="var(--sufra-red)"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <path
        d="M17 31H34M17 39H28"
        stroke="#111111"
        strokeWidth="2.2"
        strokeLinecap="round"
      />
      {/* Installment coin badge */}
      <circle
        cx="45"
        cy="42"
        r="12"
        fill="var(--sufra-yellow)"
        stroke="#111111"
        strokeWidth="2.2"
      />
      <path
        d="M40.5 42L43.5 45L49.5 39"
        stroke="#111111"
        strokeWidth="2.4"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* ── Main Client Component ───────────────────────────────────────────────── */

export default function WalletClient({
  locale,
  dict,
  comingSoonDict,
}: WalletClientProps) {
  const isRtl = locale === "ar";
  const shouldReduceMotion = useReducedMotion();

  // Read-only auth check for signed-in customer name (never touches wallet APIs)
  const [customerName, setCustomerName] = useState<string | null>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [mounted, setMounted] = useState(false);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);

  // Animated balance count-up state
  const [displayBalance, setDisplayBalance] = useState<number>(
    shouldReduceMotion ? WALLET_DEMO_DATA.balance : 0
  );

  // Card pointer tilt & sheen state (desktop only)
  const cardRef = useRef<HTMLDivElement>(null);
  const pointerX = useMotionValue(0.5);
  const pointerY = useMotionValue(0.5);
  const sheenOpacity = useMotionValue(0);

  const rotateX = useSpring(useTransform(pointerY, [0, 1], [6, -6]), {
    stiffness: 220,
    damping: 24,
  });
  const rotateY = useSpring(useTransform(pointerX, [0, 1], [-6, 6]), {
    stiffness: 220,
    damping: 24,
  });
  const sheenBg = useTransform(
    [pointerX, pointerY],
    ([px, py]: number[]) =>
      `radial-gradient(circle 280px at ${Math.round(px * 100)}% ${Math.round(
        py * 100
      )}%, color-mix(in srgb, var(--sufra-yellow) 24%, transparent), transparent 72%)`
  );

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    let active = true;
    async function loadUser() {
      try {
        const res = await fetch("/api/v1/auth/me", { cache: "no-store" });
        if (!active) return;
        if (res.ok) {
          const json = await res.json();
          const fullName = json?.data?.fullName;
          if (json?.success && typeof fullName === "string" && fullName.trim()) {
            setCustomerName(fullName.trim());
          }
        }
      } catch {
        // Fallback smoothly to demo customer name
      } finally {
        if (active) setAuthLoading(false);
      }
    }
    loadUser();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (shouldReduceMotion) {
      setDisplayBalance(WALLET_DEMO_DATA.balance);
      return;
    }
    const controls = animate(0, WALLET_DEMO_DATA.balance, {
      duration: 1.0,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setDisplayBalance(Math.round(latest)),
    });
    return () => controls.stop();
  }, [shouldReduceMotion]);

  const t = {
    pageTitle: dict?.pageTitle ?? "Sufra Wallet",
    accountHolder: dict?.accountHolder ?? "Account holder",
    demoCustomerName: dict?.demoCustomerName ?? WALLET_DEMO_DATA.customerName,
    balanceLabel: dict?.balanceLabel ?? "Available balance",
    deductedNextWeek: dict?.deductedNextWeek ?? "Deducted next week",
    nextDeductionDate: dict?.nextDeductionDate ?? "Next deduction",
    demoTag: dict?.demoTag ?? "Demo",
    actionsAriaLabel: dict?.actionsAriaLabel ?? "Wallet quick actions",
    actionWithdraw: dict?.actionWithdraw ?? "Withdraw",
    actionTopUp: dict?.actionTopUp ?? "Top up",
    actionPayInstallment: dict?.actionPayInstallment ?? "Pay installment",
    growthTitle: dict?.growthTitle ?? "Balance growth",
    growthSubtitle: dict?.growthSubtitle ?? "Last 8 weeks",
    installmentsTitle: dict?.installmentsTitle ?? "Installments",
    installmentsTotal: dict?.installmentsTotal ?? "Total",
    installmentsPaid: dict?.installmentsPaid ?? "Paid",
    installmentsRemaining: dict?.installmentsRemaining ?? "Remaining",
    installmentPaid: dict?.installmentPaid ?? "Paid",
    installmentNext: dict?.installmentNext ?? "Next",
    installmentUpcoming: dict?.installmentUpcoming ?? "Upcoming",
    transactionsTitle: dict?.transactionsTitle ?? "Recent transactions",
    typeTopUp: dict?.typeTopUp ?? "Top up",
    typeDeduction: dict?.typeDeduction ?? "Weekly deduction",
    typeRefund: dict?.typeRefund ?? "Refund",
    typePromo: dict?.typePromo ?? "Promo credit",
    topUpTitle: dict?.topUpTitle ?? "Top up Sufra Wallet",
    topUpBody: dict?.topUpBody ?? "",
    topUpCta: dict?.topUpCta ?? "Top up Sufra Wallet",
    comingSoonBadge: dict?.comingSoonBadge ?? "Coming soon",
    paymentMethodsNote: dict?.paymentMethodsNote ?? "Payment methods open at launch",
    currencyLabel: dict?.currencyLabel ?? "EGP",
  };

  const resolvedCustomerName = customerName || t.demoCustomerName;

  const numFmt = useMemo(
    () => new Intl.NumberFormat("en-EG", { maximumFractionDigits: 0 }),
    []
  );
  const shortDateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(isRtl ? "ar-EG-u-nu-latn" : "en-EG", {
        day: "numeric",
        month: "short",
      }),
    [isRtl]
  );
  const fullDateFmt = useMemo(
    () =>
      new Intl.DateTimeFormat(isRtl ? "ar-EG-u-nu-latn" : "en-EG", {
        day: "numeric",
        month: "short",
        year: "numeric",
      }),
    [isRtl]
  );

  const chartData = useMemo(
    () =>
      WALLET_DEMO_DATA.balanceHistory.map((pt) => ({
        ...pt,
        label: shortDateFmt.format(new Date(pt.date)),
        fullDate: fullDateFmt.format(new Date(pt.date)),
      })),
    [fullDateFmt, shortDateFmt]
  );

  const remainingPlan = Math.max(
    0,
    WALLET_DEMO_DATA.totalInstallmentPlan - WALLET_DEMO_DATA.paidInstallments
  );
  const paidPercent =
    WALLET_DEMO_DATA.totalInstallmentPlan > 0
      ? Math.round(
          (WALLET_DEMO_DATA.paidInstallments /
            WALLET_DEMO_DATA.totalInstallmentPlan) *
            100
        )
      : 0;

  const handleCardPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (shouldReduceMotion || e.pointerType !== "mouse" || !cardRef.current) return;
    const rect = cardRef.current.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return;
    const nx = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const ny = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    pointerX.set(nx);
    pointerY.set(ny);
    sheenOpacity.set(1);
  };

  const handleCardPointerLeave = () => {
    pointerX.set(0.5);
    pointerY.set(0.5);
    sheenOpacity.set(0);
  };

  const getTransactionTypeLabel = (type: WalletTransactionItem["type"]) => {
    switch (type) {
      case "TOP_UP":
        return t.typeTopUp;
      case "ORDER_PAYMENT":
        return t.typeDeduction;
      case "REFUND":
        return t.typeRefund;
      case "PROMO_CREDIT":
        return t.typePromo;
    }
  };

  const renderTransactionIcon = (tx: WalletTransactionItem) => {
    if (tx.type === "REFUND") return <RotateCcw className="w-4 h-4" />;
    if (tx.type === "PROMO_CREDIT") return <Sparkles className="w-4 h-4" />;
    if (tx.direction === "DEBIT") return <ArrowUpRight className="w-4 h-4" />;
    return <ArrowDownLeft className="w-4 h-4" />;
  };

  return (
    <main className="flex-1 w-full bg-neutral-50 pb-16 pt-4 sm:pt-6">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">
        <h1 className="sr-only">{t.pageTitle}</h1>

        {/* 1. BIG SUFRA WALLET CARD (First visual hero block under navbar) */}
        <section aria-label={t.pageTitle} style={{ perspective: 1200 }}>
          <motion.div
            ref={cardRef}
            onPointerMove={handleCardPointerMove}
            onPointerLeave={handleCardPointerLeave}
            whileTap={shouldReduceMotion ? undefined : { scale: 0.98 }}
            style={{
              backgroundColor: "var(--sufra-red)",
              ...(shouldReduceMotion ? {} : { rotateX, rotateY }),
            }}
            className="relative w-full min-h-[210px] sm:min-h-[320px] lg:min-h-[360px] rounded-2xl sm:rounded-3xl p-6 sm:p-10 shadow-sm overflow-hidden flex flex-col justify-between text-white select-none"
          >
            {/* Soft yellow sheen tracking pointer (desktop mouse + reduced-motion safe) */}
            {!shouldReduceMotion && (
              <motion.div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: sheenBg,
                  opacity: sheenOpacity,
                }}
              />
            )}

            {/* Top Customer Row (no corner logos, no decorative circle blobs) */}
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div className="text-start">
                <p className="text-xs sm:text-sm font-medium text-white/75">
                  {t.accountHolder}
                </p>
                {authLoading ? (
                  <div
                    aria-hidden="true"
                    className="mt-1 h-6 w-40 rounded-md bg-white/25 animate-pulse"
                  />
                ) : (
                  <p className="text-lg sm:text-2xl font-bold text-white tracking-tight mt-0.5">
                    {resolvedCustomerName}
                  </p>
                )}
              </div>
            </div>

            {/* Balance & Next Deduction Block */}
            <div className="relative z-10 flex flex-col items-start text-start my-6 sm:my-8">
              <div className="flex flex-wrap items-center gap-2.5 mb-2">
                <span className="text-xs sm:text-sm font-semibold text-white/85">
                  {t.balanceLabel}
                </span>
                <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-white/20 text-white border border-white/25">
                  {t.demoTag}
                </span>
              </div>

              <div
                className="flex items-baseline gap-2.5 sm:gap-3.5 tabular-nums"
              >
                <span
                  dir="ltr"
                  className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-tight leading-none text-white"
                >
                  {numFmt.format(displayBalance)}
                </span>
                <span
                  className="text-xl sm:text-2xl font-bold"
                  style={{ color: "var(--sufra-yellow)" }}
                >
                  {t.currencyLabel}
                </span>
              </div>

              {WALLET_DEMO_DATA.nextDeduction && (
                <div className="mt-4 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs sm:text-sm text-white/85">
                  <CalendarClock className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>{t.deductedNextWeek}:</span>
                  <span className="font-bold text-white tabular-nums">
                    <span dir="ltr">
                      {numFmt.format(WALLET_DEMO_DATA.nextDeduction.amount)}
                    </span>{" "}
                    {t.currencyLabel}
                  </span>
                  <span className="text-white/75">
                    ({t.nextDeductionDate}:{" "}
                    <span dir="ltr">
                      {fullDateFmt.format(
                        new Date(WALLET_DEMO_DATA.nextDeduction.date)
                      )}
                    </span>
                    )
                  </span>
                </div>
              )}
            </div>

            {/* Spacer row so text stays well clear of bottom-left pepper */}
            <div className="h-6 sm:h-8" aria-hidden="true" />

            {/* Sufra pepper icon anchored inside bottom-left card padding, lifted to crisp white (88% opacity) */}
            <svg width="0" height="0" aria-hidden="true" className="absolute">
              <defs>
                <filter id="sufra-white-pepper">
                  <feColorMatrix
                    type="matrix"
                    values="0 0 0 0 1  0 0 0 0 1  0 0 0 0 1  0 0 0 4.4 0"
                  />
                </filter>
              </defs>
            </svg>
            <div
              aria-hidden="true"
              className="pointer-events-none absolute bottom-5 left-5 sm:bottom-7 sm:left-8"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/SufraIcon2.svg"
                alt=""
                width={84}
                height={78}
                className="w-15 h-auto sm:w-20 lg:w-[84px] block"
                style={{ filter: "url(#sufra-white-pepper)" }}
              />
            </div>
          </motion.div>
        </section>

        {/* 2. ACTIONS ROW (Withdraw, Top up, Pay installment — mobile scroll-snap slider without chrome, desktop 3-col grid) */}
        <section aria-label={t.actionsAriaLabel}>
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 scrollbar-none carousel-scroll md:grid md:grid-cols-3 md:gap-5 md:overflow-visible">
            {[
              {
                key: "withdraw",
                label: t.actionWithdraw,
                illustration: <WithdrawIllustration />,
              },
              {
                key: "topup",
                label: t.actionTopUp,
                illustration: <TopUpIllustration />,
              },
              {
                key: "installment",
                label: t.actionPayInstallment,
                illustration: <PayInstallmentIllustration />,
              },
            ].map((action) => (
              <button
                key={action.key}
                type="button"
                onClick={() => setComingSoonOpen(true)}
                className="shrink-0 w-[68%] sm:w-[44%] md:w-auto snap-start min-h-[76px] bg-white border border-neutral-200 hover:border-neutral-400 rounded-2xl p-4 sm:p-5 flex items-center gap-4 text-start transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--sufra-red)] focus-visible:ring-offset-2"
              >
                {action.illustration}
                <div className="min-w-0 flex-1">
                  <span className="block text-base sm:text-lg font-bold text-black truncate">
                    {action.label}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </section>

        {/* 3. BALANCE GROWTH INDICATOR (8-week AreaChart) */}
        <motion.section
          initial={shouldReduceMotion ? false : { opacity: 0, y: 12 }}
          whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.35 }}
          aria-labelledby="wallet-growth-heading"
          className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <div className="text-start">
              <h2
                id="wallet-growth-heading"
                className="text-lg sm:text-xl font-extrabold text-black tracking-tight"
              >
                {t.growthTitle}
              </h2>
              <p className="text-xs sm:text-sm text-neutral-600 mt-0.5">
                {t.growthSubtitle}
              </p>
            </div>
            <div
              className="text-sm sm:text-base font-extrabold text-black tabular-nums bg-neutral-100 px-3 py-1 rounded-full"
            >
              <span dir="ltr">{numFmt.format(WALLET_DEMO_DATA.balance)}</span>{" "}
              {t.currencyLabel}
            </div>
          </div>

          <div className="w-full h-[140px] sm:h-[200px] overflow-hidden">
            {mounted ? (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart
                  data={chartData}
                  margin={{ top: 8, right: 12, left: 4, bottom: 0 }}
                >
                  <CartesianGrid
                    stroke="#E5E5E5"
                    strokeDasharray="3 3"
                    vertical={false}
                  />
                  <XAxis
                    dataKey="label"
                    reversed={isRtl}
                    tick={{ fontSize: 11, fill: "#525252" }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    orientation={isRtl ? "right" : "left"}
                    tick={{ fontSize: 11, fill: "#525252" }}
                    axisLine={false}
                    tickLine={false}
                    width={46}
                    tickFormatter={(v) => numFmt.format(Number(v))}
                  />
                  <Tooltip
                    formatter={(value) => [
                      `${numFmt.format(Number(value ?? 0))} ${t.currencyLabel}`,
                      t.balanceLabel,
                    ]}
                    labelFormatter={(_, payload) =>
                      payload?.[0]?.payload?.fullDate ?? ""
                    }
                    contentStyle={{
                      backgroundColor: "#FFFFFF",
                      borderColor: "#E5E5E5",
                      borderRadius: "12px",
                      fontSize: "12px",
                      color: "#111111",
                    }}
                  />
                  <Area
                    type="monotone"
                    dataKey="balance"
                    stroke="var(--sufra-red)"
                    strokeWidth={3}
                    fill="var(--sufra-yellow)"
                    fillOpacity={0.28}
                    dot={{ r: 3, fill: "var(--sufra-red)", strokeWidth: 0 }}
                    activeDot={{
                      r: 5,
                      fill: "var(--sufra-red)",
                      stroke: "#FFFFFF",
                      strokeWidth: 2,
                    }}
                    isAnimationActive={!shouldReduceMotion}
                    animationDuration={900}
                  />
                </AreaChart>
              </ResponsiveContainer>
            ) : (
              <div
                aria-hidden="true"
                className="w-full h-full rounded-xl bg-neutral-100 animate-pulse"
              />
            )}
          </div>
        </motion.section>

        {/* 4. INSTALLMENTS */}
        <section
          aria-labelledby="wallet-installments-heading"
          className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6"
        >
          <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
            <h2
              id="wallet-installments-heading"
              className="text-lg sm:text-xl font-extrabold text-black tracking-tight"
            >
              {t.installmentsTitle}
            </h2>

            <div className="flex flex-wrap items-center gap-4 text-xs sm:text-sm">
              <div>
                <span className="text-neutral-500 me-1.5">
                  {t.installmentsTotal}:
                </span>
                <span className="font-bold text-black tabular-nums">
                  <span dir="ltr">
                    {numFmt.format(WALLET_DEMO_DATA.totalInstallmentPlan)}
                  </span>{" "}
                  {t.currencyLabel}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 me-1.5">
                  {t.installmentsPaid}:
                </span>
                <span className="font-bold text-black tabular-nums">
                  <span dir="ltr">
                    {numFmt.format(WALLET_DEMO_DATA.paidInstallments)}
                  </span>{" "}
                  {t.currencyLabel}
                </span>
              </div>
              <div>
                <span className="text-neutral-500 me-1.5">
                  {t.installmentsRemaining}:
                </span>
                <span className="font-bold text-black tabular-nums">
                  <span dir="ltr">{numFmt.format(remainingPlan)}</span>{" "}
                  {t.currencyLabel}
                </span>
              </div>
            </div>
          </div>

          {/* Simple Progress Bar */}
          <div
            role="progressbar"
            aria-valuenow={paidPercent}
            aria-valuemin={0}
            aria-valuemax={100}
            className="w-full h-2.5 bg-neutral-200 rounded-full overflow-hidden mb-5"
          >
            <div
              className="h-full rounded-full transition-all duration-500"
              style={{
                width: `${paidPercent}%`,
                backgroundColor: "var(--sufra-red)",
              }}
            />
          </div>

          {/* Schedule Grid (Desktop 3-col, Mobile horizontal scroll-snap) */}
          <div className="flex overflow-x-auto snap-x snap-mandatory gap-3 pb-1 scrollbar-none carousel-scroll md:grid md:grid-cols-3 md:gap-4 md:overflow-visible">
            {WALLET_DEMO_DATA.installments.map((inst) => {
              const isNext = inst.status === "next";
              const isPaid = inst.status === "paid";
              const statusLabel = isPaid
                ? t.installmentPaid
                : isNext
                ? t.installmentNext
                : t.installmentUpcoming;

              return (
                <div
                  key={inst.id}
                  style={
                    isNext
                      ? { borderColor: "var(--sufra-red)" }
                      : undefined
                  }
                  className={`shrink-0 w-[72%] sm:w-[44%] md:w-auto snap-start rounded-xl border p-4 text-start bg-white ${
                    isNext ? "border-2" : "border-neutral-200"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span dir="ltr" className="text-xs font-medium text-neutral-600">
                      {fullDateFmt.format(new Date(inst.dueDate))}
                    </span>

                    <span
                      style={
                        isNext
                          ? {
                              color: "var(--sufra-red)",
                              backgroundColor:
                                "color-mix(in srgb, var(--sufra-red) 10%, white)",
                            }
                          : undefined
                      }
                      className={`inline-flex items-center gap-1.5 text-[11px] font-bold px-2.5 py-0.5 rounded-full ${
                        isNext
                          ? ""
                          : isPaid
                          ? "bg-neutral-900 text-white"
                          : "bg-neutral-100 text-neutral-700"
                      }`}
                    >
                      {isNext && (
                        <span
                          aria-hidden="true"
                          className="w-1.5 h-1.5 rounded-full"
                          style={{ backgroundColor: "var(--sufra-red)" }}
                        />
                      )}
                      {statusLabel}
                    </span>
                  </div>

                  <div className="text-xl font-extrabold text-black tabular-nums">
                    <span dir="ltr">{numFmt.format(inst.amount)}</span>{" "}
                    {t.currencyLabel}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* 5. RECENT TRANSACTIONS */}
        <section
          aria-labelledby="wallet-transactions-heading"
          className="bg-white border border-neutral-200 rounded-2xl p-5 sm:p-6"
        >
          <h2
            id="wallet-transactions-heading"
            className="text-lg sm:text-xl font-extrabold text-black tracking-tight mb-4"
          >
            {t.transactionsTitle}
          </h2>

          <ul className="divide-y divide-neutral-100">
            {WALLET_DEMO_DATA.transactions.map((tx, idx) => {
              const isDebit = tx.direction === "DEBIT";
              const typeLabel = getTransactionTypeLabel(tx.type);
              const localizedDesc =
                dict?.[`txDesc_${tx.id}`] ?? tx.description;

              return (
                <motion.li
                  key={tx.id}
                  initial={shouldReduceMotion ? false : { opacity: 0, y: 8 }}
                  whileInView={shouldReduceMotion ? undefined : { opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.1 }}
                  transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.28) }}
                  className="py-3.5 first:pt-1 last:pb-1 flex items-center justify-between gap-3"
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div
                      style={
                        isDebit
                          ? {
                              color: "var(--sufra-red)",
                              backgroundColor:
                                "color-mix(in srgb, var(--sufra-red) 10%, white)",
                            }
                          : undefined
                      }
                      className={`w-9 h-9 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${
                        isDebit ? "" : "bg-neutral-100 text-neutral-900"
                      }`}
                    >
                      {renderTransactionIcon(tx)}
                    </div>

                    <div className="min-w-0 text-start">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[11px] font-bold px-2 py-0.5 rounded-full bg-neutral-100 text-neutral-800">
                          {typeLabel}
                        </span>
                        <span dir="ltr" className="text-xs text-neutral-500">
                          {fullDateFmt.format(new Date(tx.createdAt))}
                        </span>
                      </div>
                      <p className="text-sm font-semibold text-neutral-900 mt-1 truncate">
                        {localizedDesc}
                      </p>
                    </div>
                  </div>

                  <div
                    style={
                      isDebit ? { color: "var(--sufra-red)" } : undefined
                    }
                    className={`text-sm sm:text-base font-extrabold tabular-nums shrink-0 ${
                      isDebit ? "" : "text-neutral-900"
                    }`}
                  >
                    <span dir="ltr">
                      {isDebit ? "-" : "+"}
                      {numFmt.format(tx.amount)}
                    </span>{" "}
                    {t.currencyLabel}
                  </div>
                </motion.li>
              );
            })}
          </ul>
        </section>

        {/* 6. TOP-UP BLOCK (Last block — icon grouped with title, yellow button, payment logos) */}
        <section
          aria-labelledby="wallet-topup-heading"
          className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8"
        >
          <div className="flex flex-col items-start text-start max-w-2xl">
            {/* Grouped icon tile + title + description */}
            <div className="flex items-start gap-4 mb-5">
              <div
                style={{ backgroundColor: "var(--sufra-red)" }}
                className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0"
              >
                <Wallet className="w-6 h-6" aria-hidden="true" />
              </div>

              <div className="text-start">
                <h2
                  id="wallet-topup-heading"
                  className="text-lg sm:text-xl font-extrabold text-black tracking-tight"
                >
                  {t.topUpTitle}
                </h2>
                <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                  {t.topUpBody}
                </p>
              </div>
            </div>

            {/* Primary yellow CTA button in coming-soon aria-disabled state */}
            <button
              type="button"
              aria-disabled="true"
              onClick={() => setComingSoonOpen(true)}
              style={{ backgroundColor: "var(--sufra-yellow)" }}
              className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center gap-2.5 text-black font-bold text-sm sm:text-base px-6 py-3 rounded-full cursor-pointer transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
            >
              <span>{t.topUpCta}</span>
              <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold bg-black text-white">
                {t.comingSoonBadge}
              </span>
            </button>

            {/* Payment method logos + launch note */}
            <div className="mt-6 pt-5 border-t border-neutral-100 w-full flex flex-wrap items-center gap-4">
              <div className="flex items-center gap-3 grayscale opacity-75">
                <Image
                  src="/Visa.svg"
                  alt="Visa"
                  width={42}
                  height={26}
                  className="h-5 w-auto object-contain"
                />
                <Image
                  src="/Master.svg"
                  alt="MasterCard"
                  width={42}
                  height={26}
                  className="h-5 w-auto object-contain"
                />
                <Image
                  src="/Instapay.svg"
                  alt="InstaPay"
                  width={54}
                  height={26}
                  className="h-5 w-auto object-contain"
                />
                <Image
                  src="/pay/boxicons_wallet-note.svg"
                  alt="Sufra Wallet"
                  width={24}
                  height={24}
                  className="h-5 w-5 object-contain"
                />
              </div>
              <p className="text-xs font-medium text-neutral-500">
                {t.paymentMethodsNote}
              </p>
            </div>
          </div>
        </section>
      </div>

      <ComingSoonModal
        isOpen={comingSoonOpen}
        onClose={() => setComingSoonOpen(false)}
        locale={locale}
        dict={comingSoonDict}
      />
    </main>
  );
}
