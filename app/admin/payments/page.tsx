"use client";

import React, { useEffect, useState, useCallback } from "react";
import Image from "next/image";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
  CardsSkeleton,
} from "../_components/AdminPrimitives";
import {
  formatCairoDateTime,
  formatEgp,
  formatNumberLatin,
  formatRelativeTime,
} from "@/lib/admin/format";
import { canManageOrders } from "@/lib/admin/roles";
import {
  Wallet,
  RefreshCw,
  Check,
  X,
  ZoomIn,
} from "lucide-react";

interface PendingPayment {
  id: string;
  amount: number;
  currency: string;
  status: string;
  proofScreenshotUrl: string | null;
  createdAt: string;
  order: {
    id: string;
    orderNumber: string;
    total: number;
    subtotal: number;
    deliveryFee: number;
    user: {
      id: string;
      fullName: string;
      email: string;
      phone: string | null;
    };
    items: Array<{
      id: string;
      productName: string;
      quantity: number;
      unitPrice: number;
      subtotal: number;
    }>;
    address: {
      fullName: string;
      phone: string;
      street: string;
      city: string;
      governorate: string;
    } | null;
  };
}

export default function AdminPaymentsPage() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageOrders(user.role);

  const [payments, setPayments] = useState<PendingPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [rejectTarget, setRejectTarget] = useState<PendingPayment | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  const fetchPending = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/payments/pending-verification");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setPayments(json.data);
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
    queueMicrotask(() => {
      if (active) void fetchPending();
    });
    return () => {
      active = false;
    };
  }, [fetchPending]);

  const handleVerify = async (paymentId: string, action: "APPROVE" | "REJECT", reason?: string) => {
    setActionLoadingId(paymentId);
    try {
      const res = await fetch(`/api/v1/admin/payments/${paymentId}/verify`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action,
          rejectionReason: action === "REJECT" ? reason : undefined,
        }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({
          variant: "success",
          title:
            action === "APPROVE"
              ? isRtl
                ? "تم قبول التحويل وتأكيد الطلب"
                : "Transfer approved & order confirmed"
              : isRtl
              ? "تم رفض التحويل وإلغاء الطلب"
              : "Transfer rejected & order cancelled",
        });
        setRejectTarget(null);
        setRejectionReason("");
        await fetchPending();
      } else {
        pushToast({ variant: "error", title: json.message || "Verification failed" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setActionLoadingId(null);
    }
  };

  const totalPendingAmount = payments.reduce((sum, p) => sum + Number(p.amount || 0), 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.walletQueue}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "مراجعة إيصالات التحويل البنكي / المحفظة مع خصم المخزون وتوثيق القرار."
              : "Review E-Wallet transfer screenshots, confirm orders atomically, or reject with reason."}
          </p>
        </div>

        <button
          type="button"
          onClick={fetchPending}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold min-h-[42px]"
        >
          <RefreshCw size={15} strokeWidth={1.75} />
          <span>{isRtl ? "تحديث الطابور" : "Refresh Queue"}</span>
        </button>
      </div>

      <SummaryStrip
        items={[
          {
            label: isRtl ? "طلبات بانتظار المراجعة" : "Pending Verifications",
            value: formatNumberLatin(payments.length, 0),
            highlight: payments.length > 0,
          },
          {
            label: isRtl ? "إجمالي المبالغ المعلقة" : "Pending Total Amount",
            value: formatEgp(totalPendingAmount, locale),
          },
        ]}
      />

      {loading ? (
        <CardsSkeleton count={2} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t.common.retry} onRetry={fetchPending} />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={<Wallet size={20} strokeWidth={1.75} />}
          title={isRtl ? "لا توجد إيصالات معلقة حالياً" : "Verification queue is clear"}
          description={
            isRtl
              ? "كل تحويلات المحفظة تم مراجعتها وتأكيدها."
              : "All submitted E-Wallet transfer proofs have been reviewed."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {payments.map((payment) => (
            <AdminCard key={payment.id} noPadding className="overflow-hidden">
              <div className="grid grid-cols-1 lg:grid-cols-12">
                {/* Details */}
                <div className="lg:col-span-8 p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8E8E8] pb-3.5">
                    <div>
                      <div className="flex items-center gap-2.5">
                        <h3 className="text-lg font-extrabold text-[#111111] tabular-nums">
                          #{payment.order.orderNumber}
                        </h3>
                        <StatusChip
                          label={t.statuses.PENDING}
                          tone="lowStock"
                        />
                      </div>
                      <p className="text-xs text-[#6B6B6B] mt-0.5">
                        {formatRelativeTime(payment.createdAt, locale)} ·{" "}
                        {formatCairoDateTime(payment.createdAt, locale)}
                      </p>
                    </div>
                    <div className="text-end">
                      <p dir="ltr" className="text-2xl font-extrabold text-[#111111] tabular-nums">
                        {formatEgp(payment.amount, locale)}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                    <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-3.5 space-y-1">
                      <p className="font-bold uppercase text-[#6B6B6B]">
                        {t.overview.customer}
                      </p>
                      <p className="text-sm font-bold text-[#111111]">
                        {payment.order.user.fullName}
                      </p>
                      <p>{payment.order.user.email}</p>
                      <p dir="ltr">{payment.order.user.phone || payment.order.address?.phone}</p>
                    </div>

                    <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-3.5 space-y-1">
                      <p className="font-bold uppercase text-[#6B6B6B]">
                        {isRtl ? "الأصناف" : "Items"}
                      </p>
                      {payment.order.items.map((item) => (
                        <div key={item.id} className="flex justify-between gap-2">
                          <span>
                            {item.quantity}× {item.productName}
                          </span>
                          <span dir="ltr" className="font-semibold tabular-nums">
                            {formatEgp(item.subtotal, locale)}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>

                  {canEdit && (
                    <div className="flex flex-wrap items-center gap-3 pt-2">
                      <button
                        type="button"
                        disabled={actionLoadingId === payment.id}
                        onClick={() => handleVerify(payment.id, "APPROVE")}
                        className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] min-h-[44px] disabled:opacity-50"
                      >
                        <Check size={16} strokeWidth={1.75} />
                        <span>
                          {actionLoadingId === payment.id
                            ? "..."
                            : isRtl
                            ? "تأكيد الدفع والطلب"
                            : "Approve & Confirm Order"}
                        </span>
                      </button>

                      <button
                        type="button"
                        disabled={actionLoadingId === payment.id}
                        onClick={() => {
                          setRejectTarget(payment);
                          setRejectionReason("");
                        }}
                        className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#ED1C24] text-[#ED1C24] text-sm font-semibold rounded-[10px] min-h-[44px]"
                      >
                        <X size={16} strokeWidth={1.75} />
                        <span>{isRtl ? "رفض التحويل" : "Reject with Reason"}</span>
                      </button>
                    </div>
                  )}
                </div>

                {/* Screenshot Proof */}
                <div className="lg:col-span-4 bg-[#FAFAFA] border-t lg:border-t-0 lg:border-s border-[#E8E8E8] p-5 flex flex-col items-center justify-center gap-3">
                  <p className="text-xs font-bold uppercase text-[#6B6B6B]">
                    {isRtl ? "إيصال التحويل" : "Transfer Screenshot"}
                  </p>
                  {payment.proofScreenshotUrl ? (
                    <button
                      type="button"
                      onClick={() => setPreviewImage(payment.proofScreenshotUrl)}
                      className="relative w-full aspect-[4/3] max-w-xs rounded-xl overflow-hidden border border-[#E8E8E8] bg-white group"
                    >
                      <Image
                        src={payment.proofScreenshotUrl}
                        alt="E-wallet transfer proof"
                        fill
                        sizes="320px"
                        className="object-contain"
                      />
                      <span className="absolute bottom-2 end-2 inline-flex items-center gap-1 px-2.5 py-1 rounded-[8px] bg-[#111111]/80 text-white text-[11px] font-semibold">
                        <ZoomIn size={13} strokeWidth={1.75} />
                        <span>{isRtl ? "تكبير" : "Enlarge"}</span>
                      </span>
                    </button>
                  ) : (
                    <p className="text-xs text-[#6B6B6B]">
                      {isRtl ? "لم يتم إرفاق صورة" : "No screenshot provided"}
                    </p>
                  )}
                </div>
              </div>
            </AdminCard>
          ))}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold text-[#111111]">
                {isRtl ? "سبب رفض التحويل" : "Rejection Reason"} (#{rejectTarget.order.orderNumber})
              </h3>
              <button
                type="button"
                onClick={() => setRejectTarget(null)}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B6B6B]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (rejectionReason.trim().length < 2) return;
                handleVerify(rejectTarget.id, "REJECT", rejectionReason.trim());
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  {isRtl ? "اكتب سبب الرفض ليتم تسجيله وإخطار العميل *" : "Required reason for audit & customer notification *"}
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={2}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder={isRtl ? "مثال: المبلغ المحول غير مطابق لقيمة الطلب" : "e.g. Amount received does not match order total"}
                  className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-[#E8E8E8]">
                <button
                  type="button"
                  onClick={() => setRejectTarget(null)}
                  className="px-4 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={rejectionReason.trim().length < 2 || actionLoadingId === rejectTarget.id}
                  className="px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-sm font-semibold disabled:opacity-50"
                >
                  {isRtl ? "تأكيد الرفض" : "Confirm Rejection"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Fullscreen Image Lightbox */}
      {previewImage && (
        <div
          className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4"
          onClick={() => setPreviewImage(null)}
        >
          <div className="relative max-w-4xl w-full max-h-[85dvh] aspect-[4/3]">
            <Image
              src={previewImage}
              alt="Enlarged transfer proof"
              fill
              sizes="900px"
              className="object-contain"
            />
          </div>
        </div>
      )}
    </div>
  );
}
