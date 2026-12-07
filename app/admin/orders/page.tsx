"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
  TableSkeleton,
  resolveOrderTone,
} from "../_components/AdminPrimitives";
import {
  formatCairoDateTime,
  formatEgp,
  formatEgpFromPiasters,
  formatNumberLatin,
  formatRelativeTime,
} from "@/lib/admin/format";
import { canManageOrders } from "@/lib/admin/roles";
import {
  Search,
  ShoppingCart,
  Eye,
  Mail,
  X,
  Clock,
} from "lucide-react";

interface OrderListRow {
  id: string;
  orderNumber: string;
  customer: { id: string; fullName: string; email: string; phone: string | null };
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  walletStatus: string | null;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  itemsCount: number;
  lastUpdatedBy: string | null;
  createdAt: string;
}

interface OrderDetailPayload {
  id: string;
  orderNumber: string;
  status: string;
  paymentStatus: string;
  paymentMethod: string;
  subtotal: number;
  deliveryFee: number;
  discount: number;
  total: number;
  createdAt: string;
  user: { fullName: string; email: string; phone: string | null; locale: string };
  address: {
    fullName: string;
    phone: string;
    governorate: string;
    city: string;
    area: string;
    street: string;
    building: string;
    floor?: string | null;
    apartment?: string | null;
    notes?: string | null;
  };
  statusTimeline?: Array<{
    status: string;
    changedAt: string;
    changedByName?: string;
    note?: string;
  }>;
  items: Array<{
    id: string;
    productName: string;
    productNameEn: string;
    productNameAr: string | null;
    quantity: number;
    unitPrice: number;
    basePriceSnapshotPiasters: number;
    unitPriceSnapshotPiasters: number;
    discountSnapshotPiasters: number;
    ingredientsSnapshot: Array<{
      ingredientId: string;
      nameEn: string;
      nameAr: string | null;
      quantity: number;
      defaultQuantity: number;
      unitPricePiasters: number;
      unitLabelEn: string;
      unitLabelAr: string | null;
    }>;
    subtotal: number;
  }>;
  confirmationEmail: {
    subject: string;
    status: string;
    sentAt: string;
    recipientEmail: string;
    htmlSnapshot: string;
  } | null;
}

const ORDER_STATUSES = [
  "PENDING",
  "CONFIRMED",
  "PREPARING",
  "READY",
  "OUT_FOR_DELIVERY",
  "DELIVERED",
  "CANCELLED",
];

function AdminOrdersInner() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageOrders(user.role);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [orders, setOrders] = useState<OrderListRow[]>([]);
  const [summary, setSummary] = useState({
    totalCount: 0,
    totalRevenue: 0,
    pendingCount: 0,
    inKitchenCount: 0,
    deliveredCount: 0,
  });
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    totalPages: 1,
    totalCount: 0,
  });

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [paymentMethod, setPaymentMethod] = useState(searchParams.get("paymentMethod") || "");
  const [filterMode, setFilterMode] = useState(searchParams.get("filter") || "");
  const [fromDate, setFromDate] = useState(searchParams.get("from") || "");
  const [toDate, setToDate] = useState(searchParams.get("to") || "");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const [detailOrder, setDetailOrder] = useState<OrderDetailPayload | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [showEmailReprint, setShowEmailReprint] = useState(false);

  const syncUrl = useCallback(
    (overrides: Record<string, string | number>) => {
      const p = new URLSearchParams();
      const vals = {
        search,
        status: statusFilter,
        paymentMethod,
        filter: filterMode,
        from: fromDate,
        to: toDate,
        page: 1,
        ...overrides,
      };
      if (String(vals.search).trim()) p.set("search", String(vals.search).trim());
      if (vals.status) p.set("status", String(vals.status));
      if (vals.paymentMethod) p.set("paymentMethod", String(vals.paymentMethod));
      if (vals.filter) p.set("filter", String(vals.filter));
      if (vals.from) p.set("from", String(vals.from));
      if (vals.to) p.set("to", String(vals.to));
      if (Number(vals.page) > 1) p.set("page", String(vals.page));

      const qs = p.toString();
      router.replace(qs ? `/admin/orders?${qs}` : "/admin/orders", { scroll: false });
    },
    [search, statusFilter, paymentMethod, filterMode, fromDate, toDate, router]
  );

  const fetchOrders = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: String(page), limit: "25" });
        if (search.trim()) params.set("search", search.trim());
        if (statusFilter) params.set("status", statusFilter);
        if (paymentMethod) params.set("paymentMethod", paymentMethod);
        if (filterMode) params.set("filter", filterMode);
        if (fromDate) params.set("from", fromDate);
        if (toDate) params.set("to", toDate);

        const res = await fetch(`/api/v1/admin/orders?${params.toString()}`);
        const json = await res.json();
        if (json.success) {
          setOrders(json.data);
          if (json.summary) setSummary(json.summary);
          setPagination(json.pagination);
        } else {
          setError(json.message || t.common.loadError);
        }
      } catch {
        setError(t.common.loadError);
      } finally {
        setLoading(false);
      }
    },
    [search, statusFilter, paymentMethod, filterMode, fromDate, toDate, t.common.loadError]
  );

  useEffect(() => {
    let active = true;
    const pg = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    queueMicrotask(() => {
      if (active) void fetchOrders(pg);
    });
    return () => {
      active = false;
    };
  }, [fetchOrders, searchParams]);

  const openOrderDetail = async (id: string) => {
    setLoadingDetail(true);
    setShowEmailReprint(false);
    try {
      const res = await fetch(`/api/v1/admin/orders/${id}`);
      const json = await res.json();
      if (json.success) {
        setDetailOrder(json.data);
      } else {
        pushToast({ variant: "error", title: json.message || "Could not load order" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setLoadingDetail(false);
    }
  };

  const handleStatusUpdate = async (orderId: string, nextStatus: string) => {
    setUpdatingId(orderId);
    try {
      const res = await fetch(`/api/v1/admin/orders/${orderId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم تحديث حالة الطلب" : "Order updated" });
        await fetchOrders(pagination.page);
        if (detailOrder?.id === orderId) {
          await openOrderDetail(orderId);
        }
      } else {
        pushToast({ variant: "error", title: json.message || "Update failed" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setUpdatingId(null);
    }
  };

  const statusText = (s: string) =>
    (t.statuses as Record<string, string>)[s] || s;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.orders}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "إدارة الطلبات مع خصم المخزون المقفول ولقطات الأسعار التاريخية."
              : "Manage fulfillment, transactional stock locks, and historical price snapshots."}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            const next = filterMode === "stuck" ? "" : "stuck";
            setFilterMode(next);
            syncUrl({ filter: next, page: 1 });
          }}
          className={`inline-flex items-center gap-2 px-3.5 py-2.5 rounded-[10px] border text-xs font-semibold min-h-[42px] ${
            filterMode === "stuck"
              ? "bg-[#ED1C24] text-white border-[#ED1C24]"
              : "bg-white border-[#E8E8E8] text-[#111111] hover:bg-[#FAFAFA]"
          }`}
        >
          <Clock size={15} strokeWidth={1.75} />
          <span>{isRtl ? "طلبات متأخرة (+2 ساعة)" : "Stuck Queue (>2h)"}</span>
        </button>
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "إجمالي المطابق" : "Matching Orders", value: formatNumberLatin(summary.totalCount, 0) },
          { label: isRtl ? "قيمة المبيعات" : "Order Value", value: formatEgp(summary.totalRevenue, locale) },
          {
            label: t.statuses.PENDING,
            value: formatNumberLatin(summary.pendingCount, 0),
            highlight: summary.pendingCount > 0,
          },
          { label: t.statuses.DELIVERED, value: formatNumberLatin(summary.deliveredCount, 0) },
        ]}
      />

      {/* Filter Bar */}
      <AdminCard className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative flex items-center">
            <Search size={16} strokeWidth={1.75} className="absolute start-3 text-[#6B6B6B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                syncUrl({ search: e.target.value, page: 1 });
              }}
              placeholder={isRtl ? "رقم الطلب، اسم العميل، الهاتف..." : "Order #, customer name, phone..."}
              className="w-full h-10 ps-9 pe-3 border border-[#E8E8E8] rounded-[10px] text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value);
                syncUrl({ status: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
            >
              <option value="">{isRtl ? "كل الحالات" : "All statuses"}</option>
              {ORDER_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {statusText(s)}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={paymentMethod}
              onChange={(e) => {
                setPaymentMethod(e.target.value);
                syncUrl({ paymentMethod: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
            >
              <option value="">{isRtl ? "كل طرق الدفع" : "All methods"}</option>
              <option value="COD">COD</option>
              <option value="CARD">Card</option>
              <option value="WALLET">Wallet</option>
              <option value="E_WALLET_MANUAL">E-Wallet</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                syncUrl({ from: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                syncUrl({ to: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm"
            />
          </div>
        </div>
      </AdminCard>

      {loading ? (
        <TableSkeleton rows={6} cols={8} />
      ) : error ? (
        <ErrorState
          message={error}
          retryLabel={t.common.retry}
          onRetry={() => fetchOrders(pagination.page)}
        />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<ShoppingCart size={20} strokeWidth={1.75} />}
          title={t.common.noData}
        />
      ) : (
        <>
          <AdminCard noPadding className="hidden lg:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                    <th className="px-4 py-3 text-start">{t.overview.orderNumber}</th>
                    <th className="px-4 py-3 text-start">{t.overview.customer}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "الأصناف" : "Items"}</th>
                    <th className="px-4 py-3 text-start">{t.overview.amount}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "الدفع / المحفظة" : "Payment"}</th>
                    <th className="px-4 py-3 text-start">{t.overview.fulfillment}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "آخر معدل" : "Last Touched"}</th>
                    <th className="px-4 py-3 text-start">{t.overview.time}</th>
                    <th className="px-4 py-3 text-end">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E8]">
                  {orders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-4 py-3.5 font-bold text-[#111111] tabular-nums whitespace-nowrap">
                        #{ord.orderNumber}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-semibold text-[#111111]">{ord.customer.fullName}</p>
                        <p className="text-xs text-[#6B6B6B]" dir="ltr">
                          {ord.customer.phone || ord.customer.email}
                        </p>
                      </td>
                      <td className="px-4 py-3.5 font-bold tabular-nums">
                        {formatNumberLatin(ord.itemsCount, 0)}
                      </td>
                      <td className="px-4 py-3.5 font-bold tabular-nums whitespace-nowrap">
                        {formatEgp(ord.total, locale)}
                      </td>
                      <td className="px-4 py-3.5 space-y-1">
                        <div className="text-xs font-bold text-[#111111]">{ord.paymentMethod}</div>
                        <StatusChip
                          label={statusText(ord.walletStatus || ord.paymentStatus)}
                          tone={resolveOrderTone(ord.walletStatus || ord.paymentStatus)}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        {canEdit ? (
                          <select
                            disabled={updatingId === ord.id}
                            value={ord.status}
                            onChange={(e) => handleStatusUpdate(ord.id, e.target.value)}
                            className="px-2.5 py-1.5 border border-[#E8E8E8] rounded-[8px] text-xs font-semibold bg-white"
                          >
                            {ORDER_STATUSES.map((s) => (
                              <option key={s} value={s}>
                                {statusText(s)}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <StatusChip
                            label={statusText(ord.status)}
                            tone={resolveOrderTone(ord.status)}
                          />
                        )}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#6B6B6B]">
                        {ord.lastUpdatedBy || "—"}
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#6B6B6B] whitespace-nowrap">
                        <div>{formatRelativeTime(ord.createdAt, locale)}</div>
                        <div className="text-[11px]">{formatCairoDateTime(ord.createdAt, locale)}</div>
                      </td>
                      <td className="px-4 py-3.5 text-end">
                        <button
                          type="button"
                          onClick={() => openOrderDetail(ord.id)}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                        >
                          <Eye size={14} strokeWidth={1.75} />
                          <span>{t.common.viewDetails}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>

          {/* Mobile Stacked Cards */}
          <div className="lg:hidden space-y-3">
            {orders.map((ord) => (
              <AdminCard key={ord.id} className="p-4 space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-[#111111] tabular-nums">
                      #{ord.orderNumber} · {formatEgp(ord.total, locale)}
                    </p>
                    <p className="text-xs text-[#6B6B6B]">
                      {ord.customer.fullName} · {ord.customer.phone || ord.customer.email}
                    </p>
                  </div>
                  <StatusChip
                    label={statusText(ord.status)}
                    tone={resolveOrderTone(ord.status)}
                  />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#E8E8E8] text-xs">
                  <span className="text-[#6B6B6B]">
                    {ord.paymentMethod} · {formatRelativeTime(ord.createdAt, locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openOrderDetail(ord.id)}
                    className="px-3.5 py-2 rounded-[8px] border border-[#E8E8E8] text-xs font-semibold min-h-[40px]"
                  >
                    {t.common.viewDetails}
                  </button>
                </div>
              </AdminCard>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#6B6B6B]">
                {t.common.pageOf
                  .replace("{page}", String(pagination.page))
                  .replace("{total}", String(pagination.totalPages))}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => syncUrl({ page: pagination.page - 1 })}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40 min-h-[40px]"
                >
                  {t.common.previous}
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => syncUrl({ page: pagination.page + 1 })}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40 min-h-[40px]"
                >
                  {t.common.next}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* Order Detail Modal / Drawer */}
      {(detailOrder || loadingDetail) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-3xl w-full p-6 space-y-5 my-8 max-h-[88dvh] overflow-y-auto">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3.5">
              <div>
                <h3 className="text-lg font-extrabold text-[#111111]">
                  {detailOrder ? `#${detailOrder.orderNumber}` : "..."}
                </h3>
                {detailOrder && (
                  <p className="text-xs text-[#6B6B6B]">
                    {formatCairoDateTime(detailOrder.createdAt, locale)} ·{" "}
                    {detailOrder.paymentMethod}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() => setDetailOrder(null)}
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#6B6B6B]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            {detailOrder && (
              <>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-4 space-y-1 text-xs">
                    <p className="font-bold uppercase text-[#6B6B6B]">
                      {isRtl ? "بيانات العميل" : "Customer"}
                    </p>
                    <p className="text-sm font-bold text-[#111111]">
                      {detailOrder.user.fullName}
                    </p>
                    <p>{detailOrder.user.email}</p>
                    <p dir="ltr">{detailOrder.user.phone || detailOrder.address.phone}</p>
                  </div>

                  <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-4 space-y-1 text-xs">
                    <p className="font-bold uppercase text-[#6B6B6B]">
                      {isRtl ? "عنوان التوصيل" : "Delivery Address"}
                    </p>
                    <p className="font-semibold text-[#111111]">
                      {detailOrder.address.governorate}, {detailOrder.address.city},{" "}
                      {detailOrder.address.area}
                    </p>
                    <p>
                      {detailOrder.address.street}, {isRtl ? "مبنى" : "Bldg"}{" "}
                      {detailOrder.address.building}
                    </p>
                    {detailOrder.address.notes && (
                      <p className="text-[#6B6B6B]">{detailOrder.address.notes}</p>
                    )}
                  </div>
                </div>

                {/* Line Items + Historical Snapshots */}
                <div className="space-y-2">
                  <p className="text-xs font-bold uppercase text-[#6B6B6B]">
                    {isRtl ? "الأصناف ولقطات الأسعار التاريخية" : "Order Lines & Price Snapshots"}
                  </p>
                  <div className="border border-[#E8E8E8] rounded-xl divide-y divide-[#E8E8E8]">
                    {detailOrder.items.map((item) => (
                      <div key={item.id} className="p-4 space-y-2">
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <p className="text-sm font-bold text-[#111111]">
                              {isRtl && item.productNameAr
                                ? item.productNameAr
                                : item.productNameEn}{" "}
                              <span dir="ltr" className="text-xs text-[#6B6B6B]">
                                × {item.quantity}
                              </span>
                            </p>
                            {item.basePriceSnapshotPiasters > 0 && (
                              <p className="text-[11px] text-[#6B6B6B] tabular-nums">
                                {isRtl ? "السعر الأساسي:" : "Base snapshot:"}{" "}
                                {formatEgpFromPiasters(item.basePriceSnapshotPiasters, locale)} ·{" "}
                                {isRtl ? "الخصم:" : "Discount:"}{" "}
                                {formatEgpFromPiasters(item.discountSnapshotPiasters, locale)}
                              </p>
                            )}
                          </div>
                          <span dir="ltr" className="text-sm font-extrabold tabular-nums">
                            {formatEgp(item.subtotal, locale)}
                          </span>
                        </div>

                        {Array.isArray(item.ingredientsSnapshot) &&
                          item.ingredientsSnapshot.length > 0 && (
                            <div className="flex flex-wrap gap-1.5 pt-1">
                              {item.ingredientsSnapshot.map((ing) => {
                                const delta = Number(
                                  (
                                    (ing.quantity - ing.defaultQuantity) *
                                    ing.unitPricePiasters
                                  ).toFixed(0)
                                );
                                return (
                                  <span
                                    key={ing.ingredientId}
                                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-[#FAFAFA] border border-[#E8E8E8] text-[11px]"
                                  >
                                    <span>
                                      {isRtl && ing.nameAr ? ing.nameAr : ing.nameEn}:
                                    </span>
                                    <span dir="ltr" className="font-bold">
                                      {ing.quantity} {isRtl && ing.unitLabelAr ? ing.unitLabelAr : ing.unitLabelEn}
                                    </span>
                                    {delta !== 0 && (
                                      <span
                                        dir="ltr"
                                        className={delta > 0 ? "text-[#ED1C24] font-bold" : "text-[#6B6B6B]"}
                                      >
                                        ({delta > 0 ? "+" : ""}
                                        {formatEgpFromPiasters(delta, locale)})
                                      </span>
                                    )}
                                  </span>
                                );
                              })}
                            </div>
                          )}
                      </div>
                    ))}
                  </div>
                </div>

                {/* Status Timeline */}
                {Array.isArray(detailOrder.statusTimeline) &&
                  detailOrder.statusTimeline.length > 0 && (
                    <div className="space-y-2">
                      <p className="text-xs font-bold uppercase text-[#6B6B6B]">
                        {isRtl ? "الخط الزمني للحالة" : "Status Timeline"}
                      </p>
                      <div className="border border-[#E8E8E8] rounded-xl p-3 space-y-2 text-xs">
                        {detailOrder.statusTimeline.map((entry, idx) => (
                          <div key={idx} className="flex items-center justify-between gap-2">
                            <div>
                              <StatusChip
                                label={statusText(entry.status)}
                                tone={resolveOrderTone(entry.status)}
                              />
                              {entry.changedByName && (
                                <span className="ms-2 text-[#6B6B6B]">
                                  {entry.changedByName}
                                </span>
                              )}
                              {entry.note && (
                                <span className="ms-2 text-[#111111]">· {entry.note}</span>
                              )}
                            </div>
                            <span dir="ltr" className="text-[#6B6B6B] tabular-nums">
                              {formatCairoDateTime(entry.changedAt, locale)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}

                {/* Confirmation Email Reprint */}
                <div className="pt-2 border-t border-[#E8E8E8] flex flex-wrap items-center justify-between gap-3">
                  <div className="text-sm font-extrabold tabular-nums">
                    {isRtl ? "الإجمالي النهائي:" : "Order Total:"}{" "}
                    {formatEgp(detailOrder.total, locale)}
                  </div>
                  {detailOrder.confirmationEmail && (
                    <button
                      type="button"
                      onClick={() => setShowEmailReprint((s) => !s)}
                      className="inline-flex items-center gap-2 px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] text-xs font-semibold hover:bg-[#FAFAFA]"
                    >
                      <Mail size={14} strokeWidth={1.75} />
                      <span>
                        {showEmailReprint
                          ? isRtl
                            ? "إخفاء نسخة التأكيد"
                            : "Hide Confirmation Email"
                          : isRtl
                          ? "إعادة عرض إيميل التأكيد"
                          : "Reprint Confirmation Email"}
                      </span>
                    </button>
                  )}
                </div>

                {showEmailReprint && detailOrder.confirmationEmail && (
                  <div className="border border-[#E8E8E8] rounded-xl overflow-hidden">
                    <div className="px-4 py-2 bg-[#FAFAFA] border-b border-[#E8E8E8] text-xs flex justify-between">
                      <span className="font-bold">
                        {detailOrder.confirmationEmail.subject}
                      </span>
                      <span className="text-[#6B6B6B]">
                        {detailOrder.confirmationEmail.recipientEmail}
                      </span>
                    </div>
                    <iframe
                      sandbox=""
                      title="Confirmation Email Reprint"
                      srcDoc={detailOrder.confirmationEmail.htmlSnapshot}
                      className="w-full h-72 bg-white border-0"
                    />
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={8} />}>
      <AdminOrdersInner />
    </Suspense>
  );
}
