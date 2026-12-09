"use client";

import React, { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import {
  ShoppingCart,
  TrendingUp,
  AlertTriangle,
  ImageOff,
  Clock,
  MailWarning,
  Wallet,
  ArrowUpRight,
  Package,
  History,
} from "lucide-react";
import { useAdmin } from "./_components/AdminProvider";
import {
  AdminCard,
  CardsSkeleton,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
  TableSkeleton,
  resolveOrderTone,
} from "./_components/AdminPrimitives";
import {
  formatCairoDateTime,
  formatEgp,
  formatNumberLatin,
  formatRelativeTime,
} from "@/lib/admin/format";

interface SevenDayPoint {
  date: string;
  label: string;
  revenue: number;
  orders: number;
}

interface DashboardStats {
  totalOrders: number;
  pendingOrders: number;
  totalRevenue: number;
  paidOrdersCount: number;
  totalProducts: number;
  activeProducts: number;
  totalIngredients: number;
  pendingPartnerships: number;
  todayOrdersCount: number;
  todayRevenue: number;
  sevenDayRevenueTotal: number;
  sevenDayRevenue: SevenDayPoint[];
  lowStockIngredientsCount: number;
  lowStockIngredients: Array<{
    id: string;
    name: string;
    unit: string;
    stockQuantity: number;
  }>;
  missingImageProductsCount: number;
  stuckOrdersCount: number;
  failedEmails24hCount: number;
  pendingWalletTopupsCount: number;
  pendingWalletAmount: number;
  recentActions: Array<{
    id: string;
    action: string;
    entityType: string;
    entityId: string;
    adminName: string;
    createdAt: string;
  }>;
  recentOrders: Array<{
    id: string;
    orderNumber: string;
    customerName: string;
    email: string;
    total: number;
    status: string;
    paymentStatus: string;
    createdAt: string;
  }>;
}

function SevenDaySparkline({ points }: { points: SevenDayPoint[] }) {
  if (!points || points.length === 0) return null;
  const maxVal = Math.max(...points.map((p) => p.revenue), 1);
  const width = 260;
  const height = 64;
  const padX = 6;
  const padY = 8;

  const coords = points.map((pt, idx) => {
    const x =
      points.length === 1
        ? width / 2
        : padX + (idx / (points.length - 1)) * (width - padX * 2);
    const y =
      height - padY - (pt.revenue / maxVal) * (height - padY * 2);
    return { x, y, pt };
  });

  const polyline = coords.map((c) => `${c.x.toFixed(1)},${c.y.toFixed(1)}`).join(" ");

  return (
    <div dir="ltr" className="w-full">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-16 overflow-visible"
        role="img"
        aria-label="7-day revenue sparkline"
      >
        <line
          x1={padX}
          y1={height - padY}
          x2={width - padX}
          y2={height - padY}
          stroke="#E8E8E8"
          strokeWidth="1"
        />
        <polyline
          fill="none"
          stroke="#ED1C24"
          strokeWidth="2.25"
          strokeLinecap="round"
          strokeLinejoin="round"
          points={polyline}
        />
        {coords.map((c) => (
          <circle
            key={c.pt.date}
            cx={c.x}
            cy={c.y}
            r="3"
            fill="#FFFFFF"
            stroke="#ED1C24"
            strokeWidth="2"
          />
        ))}
      </svg>
      <div className="flex items-center justify-between text-[10px] text-[#6B6B6B] tabular-nums mt-1">
        <span>{points[0]?.label}</span>
        <span>{points[points.length - 1]?.label}</span>
      </div>
    </div>
  );
}

export default function AdminDashboardPage() {
  const { locale, t } = useAdmin();
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchStats = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/stats", { cache: "no-store" });
      const json = await res.json();
      if (json.success && json.data) {
        setStats(json.data);
      } else {
        setError(json.message || t.common.loadError);
      }
    } catch {
      setError(t.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.common.loadError]);

  useEffect(() => {
    let active = true;
    fetch("/api/v1/admin/stats", { cache: "no-store" })
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json.success && json.data) {
          setStats(json.data);
          setError(null);
        } else {
          setError(json.message || t.common.loadError);
        }
      })
      .catch(() => {
        if (active) setError(t.common.loadError);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [t.common.loadError]);

  if (loading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 bg-[#E8E8E8] rounded animate-pulse" />
        <CardsSkeleton count={4} />
        <CardsSkeleton count={4} />
        <TableSkeleton rows={5} cols={6} />
      </div>
    );
  }

  if (error || !stats) {
    return (
      <ErrorState
        message={error || t.common.loadError}
        retryLabel={t.common.retry}
        onRetry={fetchStats}
      />
    );
  }

  const statusText = (code: string) =>
    (t.statuses as Record<string, string>)[code] || code;

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.overview.title}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">{t.overview.subtitle}</p>
        </div>
        <div className="flex items-center gap-2">
          <Link
            href="/admin/products"
            className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] transition-colors min-h-[44px]"
          >
            <Package size={16} strokeWidth={1.75} />
            <span>{t.nav.items.products}</span>
          </Link>
        </div>
      </div>

      {/* Summary Strip */}
      <SummaryStrip
        items={[
          { label: t.overview.todayOrders, value: formatNumberLatin(stats.todayOrdersCount, 0) },
          { label: t.overview.todayRevenue, value: formatEgp(stats.todayRevenue, locale) },
          {
            label: t.overview.activeProducts,
            value: `${formatNumberLatin(stats.activeProducts, 0)} / ${formatNumberLatin(stats.totalProducts, 0)}`,
          },
          {
            label: t.overview.totalRevenue,
            value: formatEgp(stats.totalRevenue, locale),
            highlight: stats.pendingWalletTopupsCount > 0,
          },
        ]}
      />

      {/* Row 1: 7-Day Revenue Sparkline + Operational Alert Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <AdminCard className="lg:col-span-4 flex flex-col justify-between">
          <div className="flex items-start justify-between gap-3 mb-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-[#6B6B6B]">
                {t.overview.sevenDayRevenue}
              </p>
              <p className="text-2xl font-extrabold text-[#111111] tabular-nums mt-1">
                {formatEgp(stats.sevenDayRevenueTotal, locale)}
              </p>
            </div>
            <div className="w-10 h-10 rounded-[10px] bg-[#ED1C24]/10 text-[#ED1C24] flex items-center justify-center shrink-0">
              <TrendingUp size={18} strokeWidth={1.75} />
            </div>
          </div>
          <SevenDaySparkline points={stats.sevenDayRevenue} />
        </AdminCard>

        {/* Actionable Operational Cards — each links directly to filtered list */}
        <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <Link
            href="/admin/ingredients?filter=low-stock"
            className="bg-white border border-[#E8E8E8] hover:border-[#ED1C24] rounded-2xl p-5 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-start justify-between">
              <span className="text-xs font-bold uppercase text-[#6B6B6B]">
                {t.overview.lowStockIngredients}
              </span>
              <AlertTriangle
                size={18}
                strokeWidth={1.75}
                className={stats.lowStockIngredientsCount > 0 ? "text-[#ED1C24]" : "text-[#6B6B6B]"}
              />
            </div>
            <p className="text-2xl font-extrabold text-[#111111] tabular-nums my-2">
              {formatNumberLatin(stats.lowStockIngredientsCount, 0)}
            </p>
            <div className="flex items-center justify-between text-xs font-semibold text-[#ED1C24]">
              <span>{t.overview.lowStockAction}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} />
            </div>
          </Link>

          <Link
            href="/admin/products?missingImage=true"
            className="bg-white border border-[#E8E8E8] hover:border-[#ED1C24] rounded-2xl p-5 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-start justify-between">
              <span className="text-xs font-bold uppercase text-[#6B6B6B]">
                {t.overview.missingImageProducts}
              </span>
              <ImageOff
                size={18}
                strokeWidth={1.75}
                className={stats.missingImageProductsCount > 0 ? "text-[#ED1C24]" : "text-[#6B6B6B]"}
              />
            </div>
            <p className="text-2xl font-extrabold text-[#111111] tabular-nums my-2">
              {formatNumberLatin(stats.missingImageProductsCount, 0)}
            </p>
            <div className="flex items-center justify-between text-xs font-semibold text-[#ED1C24]">
              <span>{t.overview.missingImageAction}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} />
            </div>
          </Link>

          <Link
            href="/admin/orders?filter=stuck"
            className="bg-white border border-[#E8E8E8] hover:border-[#ED1C24] rounded-2xl p-5 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-start justify-between">
              <span className="text-xs font-bold uppercase text-[#6B6B6B]">
                {t.overview.stuckOrders}
              </span>
              <Clock
                size={18}
                strokeWidth={1.75}
                className={stats.stuckOrdersCount > 0 ? "text-[#ED1C24]" : "text-[#6B6B6B]"}
              />
            </div>
            <p className="text-2xl font-extrabold text-[#111111] tabular-nums my-2">
              {formatNumberLatin(stats.stuckOrdersCount, 0)}
            </p>
            <div className="flex items-center justify-between text-xs font-semibold text-[#ED1C24]">
              <span>{t.overview.stuckOrdersAction}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} />
            </div>
          </Link>

          <Link
            href="/admin/emails?tab=history&status=FAILED"
            className="bg-white border border-[#E8E8E8] hover:border-[#ED1C24] rounded-2xl p-5 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-start justify-between">
              <span className="text-xs font-bold uppercase text-[#6B6B6B]">
                {t.overview.failedEmails24h}
              </span>
              <MailWarning
                size={18}
                strokeWidth={1.75}
                className={stats.failedEmails24hCount > 0 ? "text-[#ED1C24]" : "text-[#6B6B6B]"}
              />
            </div>
            <p className="text-2xl font-extrabold text-[#111111] tabular-nums my-2">
              {formatNumberLatin(stats.failedEmails24hCount, 0)}
            </p>
            <div className="flex items-center justify-between text-xs font-semibold text-[#ED1C24]">
              <span>{t.overview.failedEmailsAction}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} />
            </div>
          </Link>

          <Link
            href="/admin/payments"
            className="bg-white border border-[#E8E8E8] hover:border-[#ED1C24] rounded-2xl p-5 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-start justify-between">
              <span className="text-xs font-bold uppercase text-[#6B6B6B]">
                {t.overview.pendingWallets}
              </span>
              <Wallet
                size={18}
                strokeWidth={1.75}
                className={stats.pendingWalletTopupsCount > 0 ? "text-[#ED1C24]" : "text-[#6B6B6B]"}
              />
            </div>
            <div className="my-2">
              <p className="text-2xl font-extrabold text-[#111111] tabular-nums">
                {formatNumberLatin(stats.pendingWalletTopupsCount, 0)}
              </p>
              <p className="text-xs text-[#6B6B6B] tabular-nums">
                {formatEgp(stats.pendingWalletAmount, locale)}
              </p>
            </div>
            <div className="flex items-center justify-between text-xs font-semibold text-[#ED1C24]">
              <span>{t.overview.pendingWalletsAction}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} />
            </div>
          </Link>

          <Link
            href="/admin/partnerships?status=NEW"
            className="bg-white border border-[#E8E8E8] hover:border-[#ED1C24] rounded-2xl p-5 flex flex-col justify-between transition-colors"
          >
            <div className="flex items-start justify-between">
              <span className="text-xs font-bold uppercase text-[#6B6B6B]">
                {t.overview.pendingPartnerships}
              </span>
              <ShoppingCart size={18} strokeWidth={1.75} className="text-[#6B6B6B]" />
            </div>
            <p className="text-2xl font-extrabold text-[#111111] tabular-nums my-2">
              {formatNumberLatin(stats.pendingPartnerships, 0)}
            </p>
            <div className="flex items-center justify-between text-xs font-semibold text-[#ED1C24]">
              <span>{t.overview.pendingPartnershipsAction}</span>
              <ArrowUpRight size={14} strokeWidth={1.75} />
            </div>
          </Link>
        </div>
      </div>

      {/* Bottom Grid: Recent Orders + Last 10 Admin Actions */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6">
        {/* Recent Orders */}
        <AdminCard noPadding className="xl:col-span-8 overflow-hidden">
          <div className="px-6 py-4 border-b border-[#E8E8E8] flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111111]">
              {t.overview.recentOrdersTitle}
            </h2>
            <Link
              href="/admin/orders"
              className="text-xs font-semibold text-[#ED1C24] hover:underline"
            >
              {t.overview.recentOrdersViewAll}
            </Link>
          </div>

          {stats.recentOrders.length === 0 ? (
            <div className="p-6">
              <EmptyState title={t.overview.emptyOrders} />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                    <th className="px-5 py-3 text-start">{t.overview.orderNumber}</th>
                    <th className="px-5 py-3 text-start">{t.overview.customer}</th>
                    <th className="px-5 py-3 text-start">{t.overview.amount}</th>
                    <th className="px-5 py-3 text-start">{t.overview.fulfillment}</th>
                    <th className="px-5 py-3 text-start">{t.overview.payment}</th>
                    <th className="px-5 py-3 text-start">{t.overview.time}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E8] text-[13px]">
                  {stats.recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-5 py-3.5 font-bold text-[#111111] tabular-nums whitespace-nowrap">
                        <Link
                          href={`/admin/orders?search=${encodeURIComponent(o.orderNumber)}`}
                          className="hover:text-[#ED1C24]"
                        >
                          #{o.orderNumber}
                        </Link>
                      </td>
                      <td className="px-5 py-3.5">
                        <p className="font-semibold text-[#111111]">{o.customerName}</p>
                        <p className="text-xs text-[#6B6B6B]">{o.email}</p>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-[#111111] tabular-nums whitespace-nowrap">
                        {formatEgp(o.total, locale)}
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusChip label={statusText(o.status)} tone={resolveOrderTone(o.status)} />
                      </td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <StatusChip
                          label={statusText(o.paymentStatus)}
                          tone={resolveOrderTone(o.paymentStatus)}
                        />
                      </td>
                      <td className="px-5 py-3.5 text-xs text-[#6B6B6B] whitespace-nowrap">
                        <div>{formatRelativeTime(o.createdAt, locale)}</div>
                        <div className="text-[11px]">{formatCairoDateTime(o.createdAt, locale)}</div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </AdminCard>

        {/* Last 10 Admin Actions */}
        <AdminCard noPadding className="xl:col-span-4 overflow-hidden flex flex-col">
          <div className="px-6 py-4 border-b border-[#E8E8E8] flex items-center justify-between">
            <h2 className="text-base font-bold text-[#111111]">
              {t.overview.recentActivityTitle}
            </h2>
            <Link
              href="/admin/activity"
              className="text-xs font-semibold text-[#ED1C24] hover:underline"
            >
              {t.overview.recentActivityViewAll}
            </Link>
          </div>
          <div className="p-5 flex-1">
            {stats.recentActions.length === 0 ? (
              <div className="py-8 text-center flex flex-col items-center">
                <div className="w-10 h-10 rounded-[10px] bg-[#FAFAFA] border border-[#E8E8E8] text-[#6B6B6B] flex items-center justify-center mb-3">
                  <History size={18} strokeWidth={1.75} />
                </div>
                <p className="text-xs text-[#6B6B6B] max-w-xs">{t.overview.noActivityYet}</p>
              </div>
            ) : (
              <div className="divide-y divide-[#E8E8E8]">
                {stats.recentActions.map((act) => (
                  <div key={act.id} className="py-3 first:pt-0 last:pb-0">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-[#111111] uppercase">
                        {act.action}
                      </span>
                      <span className="text-[11px] text-[#6B6B6B]">
                        {formatRelativeTime(act.createdAt, locale)}
                      </span>
                    </div>
                    <p className="text-xs text-[#6B6B6B] mt-0.5 truncate">
                      {act.adminName} · {act.entityType} ({act.entityId.slice(0, 8)})
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </AdminCard>
      </div>
    </div>
  );
}
