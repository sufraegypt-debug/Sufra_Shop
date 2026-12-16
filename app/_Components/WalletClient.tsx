"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  motion,
  animate,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  Wallet,
  ArrowDownLeft,
  ArrowUpRight,
  RotateCcw,
  Sparkles,
  Clock,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import ComingSoonModal, {
  type ComingSoonDictionary,
} from "@/app/_Components/ComingSoonModal";
import type { Locale } from "@/lib/i18n.shared";

interface WalletTransactionDto {
  id: string;
  type: "TOP_UP" | "ORDER_PAYMENT" | "REFUND" | "PROMO_CREDIT";
  direction: "CREDIT" | "DEBIT";
  amount: number;
  description: string | null;
  createdAt: string;
}

interface WalletStateDto {
  hasWallet: boolean;
  wallet: {
    id: string;
    status: "ACTIVE" | "SUSPENDED" | "CLOSED";
    currency: string;
    balance: number;
    activatedAt: string | null;
  } | null;
  application: {
    status: "PENDING" | "APPROVED" | "REJECTED";
    submittedAt: string;
    rejectionReason: string | null;
  } | null;
  transactions: WalletTransactionDto[];
}

interface WalletClientProps {
  locale: Locale;
  dict: Record<string, string>;
  comingSoonDict?: ComingSoonDictionary;
}

/* ── Flat Red & Yellow Inline Illustrations ────────────────── */

function WithdrawIllustration() {
  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" fill="none" aria-hidden="true">
      <rect x="18" y="8" width="28" height="20" rx="4" fill="var(--sufra-yellow)" stroke="#111111" strokeWidth="2.2" />
      <path d="M32 23V12M32 12L27 17M32 12L37 17" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10" y="24" width="44" height="30" rx="7" fill="var(--sufra-red)" stroke="#111111" strokeWidth="2.2" />
      <rect x="38" y="34" width="16" height="10" rx="5" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      <circle cx="44" cy="39" r="2.2" fill="#111111" />
    </svg>
  );
}

function TopUpIllustration() {
  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" fill="none" aria-hidden="true">
      <rect x="18" y="7" width="28" height="20" rx="4" fill="var(--sufra-yellow)" stroke="#111111" strokeWidth="2.2" />
      <path d="M32 11V22M32 22L27 17M32 22L37 17" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="10" y="24" width="44" height="30" rx="7" fill="var(--sufra-red)" stroke="#111111" strokeWidth="2.2" />
      <rect x="38" y="34" width="16" height="10" rx="5" fill="#FFFFFF" stroke="#111111" strokeWidth="2" />
      <circle cx="44" cy="39" r="2.2" fill="#111111" />
    </svg>
  );
}

function PayInstallmentIllustration() {
  return (
    <svg viewBox="0 0 64 64" className="w-12 h-12 shrink-0" fill="none" aria-hidden="true">
      <rect x="10" y="12" width="34" height="40" rx="6" fill="#FFFFFF" stroke="#111111" strokeWidth="2.2" />
      <rect x="10" y="12" width="34" height="11" rx="4" fill="var(--sufra-red)" stroke="#111111" strokeWidth="2.2" />
      <path d="M17 31H34M17 39H28" stroke="#111111" strokeWidth="2.2" strokeLinecap="round" />
      <circle cx="45" cy="42" r="12" fill="var(--sufra-yellow)" stroke="#111111" strokeWidth="2.2" />
      <path d="M40.5 42L43.5 45L49.5 39" stroke="#111111" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export default function WalletClient({
  locale,
  dict,
  comingSoonDict,
}: WalletClientProps) {
  const isRtl = locale === "ar";
  const prefix = isRtl ? "/ar" : "/en";
  const shouldReduceMotion = useReducedMotion();

  const [customerName, setCustomerName] = useState<string | null>(null);
  const [walletState, setWalletState] = useState<WalletStateDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [comingSoonOpen, setComingSoonOpen] = useState(false);
  const [animatedBalance, setAnimatedBalance] = useState<number>(0);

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

  const loadWalletData = useCallback(async () => {
    setLoading(true);
    setLoadError(false);
    try {
      const [authRes, walletRes] = await Promise.all([
        fetch("/api/v1/auth/me", { cache: "no-store" }),
        fetch("/api/v1/wallet", { cache: "no-store" }),
      ]);

      if (authRes.ok) {
        const authJson = await authRes.json().catch(() => null);
        const fullName = authJson?.data?.fullName;
        if (authJson?.success && typeof fullName === "string" && fullName.trim()) {
          setCustomerName(fullName.trim());
        } else {
          setCustomerName(null);
        }
      } else {
        setCustomerName(null);
      }

      if (walletRes.status === 401) {
        // Signed-out visitor: State A cleanly without any invented values
        setWalletState({
          hasWallet: false,
          wallet: null,
          application: null,
          transactions: [],
        });
        return;
      }

      if (!walletRes.ok) {
        throw new Error("WALLET_FETCH_FAILED");
      }

      const walletJson = await walletRes.json();
      if (!walletJson?.success || !walletJson?.data) {
        throw new Error("WALLET_INVALID_RESPONSE");
      }

      setWalletState(walletJson.data as WalletStateDto);
    } catch {
      setLoadError(true);
      setWalletState(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadWalletData();
    });
    return () => {
      active = false;
    };
  }, [loadWalletData]);

  const realBalance =
    walletState?.hasWallet && walletState.wallet ? walletState.wallet.balance : null;

  useEffect(() => {
    if (realBalance === null || shouldReduceMotion || realBalance === 0) {
      return;
    }
    const controls = animate(0, realBalance, {
      duration: 1.0,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (latest) => setAnimatedBalance(Math.round(latest)),
    });
    return () => controls.stop();
  }, [realBalance, shouldReduceMotion]);

  const displayBalance =
    realBalance === null
      ? 0
      : shouldReduceMotion || realBalance === 0
      ? realBalance
      : animatedBalance;

  const t = {
    pageTitle: dict?.pageTitle ?? "Sufra Wallet",
    accountHolder: dict?.accountHolder ?? "Account holder",
    balanceLabel: dict?.balanceLabel ?? "Available balance",
    walletNotOpen: dict?.walletNotOpen ?? "Your wallet is not open yet",
    actionsAriaLabel: dict?.actionsAriaLabel ?? "Wallet quick actions",
    actionWithdraw: dict?.actionWithdraw ?? "Withdraw",
    actionTopUp: dict?.actionTopUp ?? "Top up",
    actionPayInstallment: dict?.actionPayInstallment ?? "Pay installment",
    actionsNote:
      dict?.actionsNote ?? "Withdrawals, top-ups and installments open when the wallet launches.",
    openTitle: dict?.openTitle ?? "Sufra Wallet",
    openBody: dict?.openBody ?? "",
    openCta: dict?.openCta ?? "Open your Sufra wallet now",
    statusActive: dict?.statusActive ?? "Active",
    statusSuspended: dict?.statusSuspended ?? "Suspended",
    suspendedNote:
      dict?.suspendedNote ?? "This wallet is suspended. Contact the Sufra team to find out why.",
    pendingTitle: dict?.pendingTitle ?? "Your request is under review",
    pendingBody: dict?.pendingBody ?? "",
    pendingSince: dict?.pendingSince ?? "Submitted on",
    rejectedTitle: dict?.rejectedTitle ?? "We need to look at your request again",
    rejectedBody: dict?.rejectedBody ?? "",
    retryCta: dict?.retryCta ?? "Submit again",
    activatedOn: dict?.activatedOn ?? "Wallet opened on",
    transactionsTitle: dict?.transactionsTitle ?? "Recent transactions",
    typeTopUp: dict?.typeTopUp ?? "Top up",
    typeDeduction: dict?.typeDeduction ?? "Order payment",
    typeRefund: dict?.typeRefund ?? "Refund",
    typePromo: dict?.typePromo ?? "Promo credit",
    currencyLabel: dict?.currencyLabel ?? "EGP",
    errorLoad: dict?.errorLoad ?? "We cannot load your wallet right now.",
    retryLoad: dict?.retryLoad ?? "Try again",
  };

  const numFmt = useMemo(
    () => new Intl.NumberFormat("en-EG", { maximumFractionDigits: 2 }),
    []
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

  const getTransactionTypeLabel = (type: WalletTransactionDto["type"]) => {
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

  const renderTransactionIcon = (tx: WalletTransactionDto) => {
    if (tx.type === "REFUND") return <RotateCcw className="w-4 h-4" />;
    if (tx.type === "PROMO_CREDIT") return <Sparkles className="w-4 h-4" />;
    if (tx.direction === "DEBIT") return <ArrowUpRight className="w-4 h-4" />;
    return <ArrowDownLeft className="w-4 h-4" />;
  };

  const isRealWallet = Boolean(walletState?.hasWallet && walletState.wallet);
  const isPending = Boolean(!isRealWallet && walletState?.application?.status === "PENDING");
  const isRejected = Boolean(!isRealWallet && walletState?.application?.status === "REJECTED");
  const isSuspended = Boolean(
    isRealWallet && walletState?.wallet && walletState.wallet.status !== "ACTIVE"
  );

  if (loadError) {
    return (
      <main className="flex-1 w-full bg-neutral-50 pb-16 pt-6 sm:pt-10">
        <div className="w-full max-w-3xl mx-auto px-4 sm:px-6">
          <h1 className="sr-only">{t.pageTitle}</h1>
          <div className="bg-white border border-neutral-200 rounded-2xl p-8 text-center space-y-4">
            <div className="w-12 h-12 rounded-full bg-red-50 text-[var(--sufra-red)] flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-base font-bold text-black">{t.errorLoad}</p>
            <button
              type="button"
              onClick={() => void loadWalletData()}
              style={{ backgroundColor: "var(--sufra-red)" }}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 rounded-full px-6 py-2.5 text-sm font-bold text-white cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" aria-hidden="true" />
              <span>{t.retryLoad}</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main className="flex-1 w-full bg-neutral-50 pb-16 pt-4 sm:pt-6">
      <div className="w-full max-w-7xl mx-auto px-4 sm:px-6 space-y-6 sm:space-y-8">
        <h1 className="sr-only">{t.pageTitle}</h1>

        {/* 1. BIG SUFRA WALLET CARD */}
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

            {/* Top Row: Account Holder + Real Wallet Status Chip (when wallet exists) */}
            <div className="relative z-10 flex items-start justify-between gap-4">
              <div className="text-start">
                <p className="text-xs sm:text-sm font-medium text-white/75">
                  {t.accountHolder}
                </p>
                {loading ? (
                  <div
                    aria-hidden="true"
                    className="mt-1 h-6 w-40 rounded-md bg-white/25 animate-pulse"
                  />
                ) : (
                  <p className="text-lg sm:text-2xl font-bold text-white tracking-tight mt-0.5">
                    {customerName || "—"}
                  </p>
                )}
              </div>

              {!loading && isRealWallet && walletState?.wallet && (
                <span
                  style={
                    isSuspended
                      ? { backgroundColor: "var(--sufra-yellow)", color: "#111111" }
                      : undefined
                  }
                  className={`inline-flex items-center px-3 py-1 rounded-full text-xs font-bold shrink-0 ${
                    isSuspended
                      ? ""
                      : "bg-white/20 text-white border border-white/25"
                  }`}
                >
                  {isSuspended ? t.statusSuspended : t.statusActive}
                </span>
              )}
            </div>

            {/* Balance or Masked State */}
            <div className="relative z-10 flex flex-col items-start text-start my-6 sm:my-8">
              <div className="flex flex-wrap items-center gap-2.5 mb-2">
                <span className="text-xs sm:text-sm font-semibold text-white/85">
                  {t.balanceLabel}
                </span>
              </div>

              {loading ? (
                <div
                  aria-hidden="true"
                  className="h-14 sm:h-16 w-48 rounded-xl bg-white/25 animate-pulse"
                />
              ) : isRealWallet && walletState?.wallet ? (
                <>
                  <div className="flex items-baseline gap-2.5 sm:gap-3.5 tabular-nums">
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
                  {isSuspended && (
                    <p className="mt-3 text-xs sm:text-sm font-medium text-white/90">
                      {t.suspendedNote}
                    </p>
                  )}
                </>
              ) : (
                <>
                  <div
                    aria-hidden="true"
                    className="text-5xl sm:text-6xl lg:text-7xl font-extrabold tracking-widest leading-none text-white"
                  >
                    •••
                  </div>
                  <p className="mt-3 text-xs sm:text-sm font-semibold text-white/90">
                    {isPending
                      ? t.pendingTitle
                      : isRejected
                      ? t.rejectedTitle
                      : t.walletNotOpen}
                  </p>
                </>
              )}
            </div>

            <div className="h-6 sm:h-8" aria-hidden="true" />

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

        {/* 2. ACTIONS ROW (Coming-soon demonstration across all 4 states) */}
        <section aria-label={t.actionsAriaLabel} className="space-y-3">
          {loading ? (
            <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
              {[0, 1, 2].map((i) => (
                <div
                  key={i}
                  aria-hidden="true"
                  className="h-[76px] rounded-2xl bg-neutral-200/70 animate-pulse"
                />
              ))}
            </div>
          ) : (
            <>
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
              <p className="text-xs sm:text-sm text-neutral-600 text-start">
                {t.actionsNote}
              </p>
            </>
          )}
        </section>

        {/* 3. REAL TRANSACTIONS (Only when wallet exists AND has at least one transaction) */}
        {!loading && isRealWallet && walletState && walletState.transactions.length > 0 && (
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
              {walletState.transactions.map((tx, idx) => {
                const isDebit = tx.direction === "DEBIT";
                const typeLabel = getTransactionTypeLabel(tx.type);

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
                        {tx.description && (
                          <p className="text-sm font-semibold text-neutral-900 mt-1 truncate">
                            {tx.description}
                          </p>
                        )}
                      </div>
                    </div>

                    <div
                      style={isDebit ? { color: "var(--sufra-red)" } : undefined}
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
        )}

        {/* 4. CLOSING BLOCK (Varies cleanly across States A, B, C, D) */}
        {loading ? (
          <div
            aria-hidden="true"
            className="h-36 rounded-2xl bg-white border border-neutral-200 animate-pulse"
          />
        ) : isRealWallet && walletState?.wallet ? (
          walletState.wallet.activatedAt ? (
            <section className="bg-white border border-neutral-200 rounded-2xl px-6 py-4">
              <p className="text-xs sm:text-sm text-neutral-600 text-start">
                {t.activatedOn}{" "}
                <span dir="ltr" className="font-semibold text-black">
                  {fullDateFmt.format(new Date(walletState.wallet.activatedAt))}
                </span>
              </p>
            </section>
          ) : null
        ) : isPending && walletState?.application ? (
          <section
            aria-labelledby="wallet-pending-heading"
            className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8"
          >
            <div className="flex items-start gap-4 max-w-2xl text-start">
              <div
                style={{ backgroundColor: "var(--sufra-yellow)" }}
                className="w-12 h-12 rounded-xl flex items-center justify-center text-black shrink-0"
              >
                <Clock className="w-6 h-6" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="wallet-pending-heading"
                  className="text-lg sm:text-xl font-extrabold text-black tracking-tight"
                >
                  {t.pendingTitle}
                </h2>
                <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                  {t.pendingBody}
                </p>
                <p className="text-xs text-neutral-500 mt-3">
                  {t.pendingSince}{" "}
                  <span dir="ltr" className="font-semibold text-black">
                    {fullDateFmt.format(new Date(walletState.application.submittedAt))}
                  </span>
                </p>
              </div>
            </div>
          </section>
        ) : isRejected && walletState?.application ? (
          <section
            aria-labelledby="wallet-rejected-heading"
            className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8"
          >
            <div className="flex flex-col items-start text-start max-w-2xl">
              <div className="flex items-start gap-4 mb-5">
                <div
                  style={{ backgroundColor: "var(--sufra-red)" }}
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0"
                >
                  <AlertCircle className="w-6 h-6" aria-hidden="true" />
                </div>
                <div>
                  <h2
                    id="wallet-rejected-heading"
                    className="text-lg sm:text-xl font-extrabold text-black tracking-tight"
                  >
                    {t.rejectedTitle}
                  </h2>
                  <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                    {t.rejectedBody}
                  </p>
                  {walletState.application.rejectionReason && (
                    <p
                      style={{
                        backgroundColor: "color-mix(in srgb, var(--sufra-red) 8%, white)",
                        color: "var(--sufra-red)",
                      }}
                      className="mt-3 rounded-xl px-4 py-2.5 text-sm font-semibold"
                    >
                      {walletState.application.rejectionReason}
                    </p>
                  )}
                </div>
              </div>

              <Link
                href={`${prefix}/wallet/open`}
                style={{ backgroundColor: "var(--sufra-yellow)" }}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center text-black font-bold text-sm sm:text-base px-6 py-3 rounded-full transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
              >
                {t.retryCta}
              </Link>
            </div>
          </section>
        ) : (
          <section
            aria-labelledby="wallet-open-heading"
            className="bg-white border border-neutral-200 rounded-2xl p-6 sm:p-8"
          >
            <div className="flex flex-col items-start text-start max-w-2xl">
              <div className="flex items-start gap-4 mb-5">
                <div
                  style={{ backgroundColor: "var(--sufra-red)" }}
                  className="w-12 h-12 rounded-xl flex items-center justify-center text-white shrink-0"
                >
                  <Wallet className="w-6 h-6" aria-hidden="true" />
                </div>

                <div>
                  <h2
                    id="wallet-open-heading"
                    className="text-lg sm:text-xl font-extrabold text-black tracking-tight"
                  >
                    {t.openTitle}
                  </h2>
                  <p className="text-sm text-neutral-600 mt-1 leading-relaxed">
                    {t.openBody}
                  </p>
                </div>
              </div>

              <Link
                href={`${prefix}/wallet/open`}
                style={{ backgroundColor: "var(--sufra-yellow)" }}
                className="w-full sm:w-auto min-h-[44px] inline-flex items-center justify-center text-black font-bold text-sm sm:text-base px-6 py-3 rounded-full transition-opacity hover:opacity-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-black focus-visible:ring-offset-2"
              >
                {t.openCta}
              </Link>
            </div>
          </section>
        )}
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
