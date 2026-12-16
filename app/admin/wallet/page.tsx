"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  CardsSkeleton,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
} from "../_components/AdminPrimitives";
import {
  formatCairoDate,
  formatCairoDateTime,
  formatNumberLatin,
  formatRelativeTime,
} from "@/lib/admin/format";
import { canManageUsers } from "@/lib/admin/roles";
import {
  IdCard,
  RefreshCw,
  Check,
  X,
  ZoomIn,
  ShieldAlert,
} from "lucide-react";

type TabStatus = "PENDING" | "APPROVED" | "REJECTED";

interface WalletAppSummary {
  id: string;
  status: TabStatus;
  fullName: string;
  phone: string;
  nationalIdMasked: string;
  submittedAt: string;
  reviewedAt: string | null;
  rejectionReason: string | null;
  walletStatus: "ACTIVE" | "SUSPENDED" | "CLOSED" | null;
  imageCount: number;
}

interface WalletAppDetail {
  id: string;
  userEmail: string;
  nationalId: string;
  dateOfBirth: string;
  governorate: string;
  area: string;
  street: string;
  frontUrl: string | null;
  backUrl: string | null;
}

export default function AdminWalletApplicationsPage() {
  const { user, locale, t, pushToast } = useAdmin();
  const canReview = canManageUsers(user.role);
  const wa = t.walletApplications;

  const [activeTab, setActiveTab] = useState<TabStatus>("PENDING");
  const [rows, setRows] = useState<WalletAppSummary[]>([]);
  const [detailsById, setDetailsById] = useState<Record<string, WalletAppDetail>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  const [rejectTarget, setRejectTarget] = useState<WalletAppSummary | null>(null);
  const [rejectionReason, setRejectionReason] = useState("");

  const [suspendTarget, setSuspendTarget] = useState<WalletAppSummary | null>(null);
  const [suspendReason, setSuspendReason] = useState("");

  const [previewImage, setPreviewImage] = useState<{ src: string; alt: string } | null>(null);

  const fetchApplications = useCallback(async () => {
    if (!canReview) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/v1/admin/wallet-applications?status=${activeTab}&limit=50`,
        { cache: "no-store" }
      );
      const json = await res.json();
      if (!json.success || !Array.isArray(json.data)) {
        setError(json.message || t.common.loadError);
        setRows([]);
        return;
      }

      const list = json.data as WalletAppSummary[];
      setRows(list);

      // Load short-lived signed image URLs + detail per visible application
      const detailEntries = await Promise.all(
        list.map(async (item) => {
          try {
            const dRes = await fetch(`/api/v1/admin/wallet-applications/${item.id}`, {
              cache: "no-store",
            });
            const dJson = await dRes.json();
            if (dJson?.success && dJson?.data) {
              return [item.id, dJson.data as WalletAppDetail] as const;
            }
          } catch {
            // Keep graceful fallback
          }
          return null;
        })
      );

      const nextMap: Record<string, WalletAppDetail> = {};
      for (const entry of detailEntries) {
        if (entry) nextMap[entry[0]] = entry[1];
      }
      setDetailsById(nextMap);
    } catch {
      setError(t.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [activeTab, canReview, t.common.loadError]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchApplications();
    });
    return () => {
      active = false;
    };
  }, [fetchApplications]);

  const handleReview = async (
    applicationId: string,
    decision: "APPROVE" | "REJECT" | "SUSPEND",
    reason?: string
  ) => {
    setActionLoadingId(applicationId);
    try {
      const res = await fetch(`/api/v1/admin/wallet-applications/${applicationId}/review`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ decision, reason }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({
          variant: "success",
          title:
            decision === "APPROVE"
              ? wa.approvedToast
              : decision === "REJECT"
              ? wa.rejectedToast
              : wa.suspendedToast,
        });
        setRejectTarget(null);
        setRejectionReason("");
        setSuspendTarget(null);
        setSuspendReason("");
        await fetchApplications();
      } else {
        pushToast({ variant: "error", title: json.message || "Review failed" });
      }
    } catch {
      pushToast({ variant: "error", title: t.common.loadError });
    } finally {
      setActionLoadingId(null);
    }
  };

  if (!canReview) {
    return (
      <EmptyState
        icon={<ShieldAlert size={20} strokeWidth={1.75} />}
        title={wa.title}
        description={wa.noPermission}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {wa.title}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">{wa.subtitle}</p>
        </div>

        <button
          type="button"
          onClick={() => void fetchApplications()}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold min-h-[42px]"
        >
          <RefreshCw size={15} strokeWidth={1.75} />
          <span>{wa.refresh}</span>
        </button>
      </div>

      {/* Status Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2">
        {(
          [
            { key: "PENDING", label: wa.pendingTab },
            { key: "APPROVED", label: wa.approvedTab },
            { key: "REJECTED", label: wa.rejectedTab },
          ] as Array<{ key: TabStatus; label: string }>
        ).map((tab) => {
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`px-4 py-2 rounded-[10px] text-xs font-bold min-h-[40px] transition-colors cursor-pointer ${
                active
                  ? "bg-[#ED1C24] text-white"
                  : "bg-white border border-[#E8E8E8] text-[#111111] hover:bg-[#FAFAFA]"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      <SummaryStrip
        items={[
          {
            label:
              activeTab === "PENDING"
                ? wa.pendingTab
                : activeTab === "APPROVED"
                ? wa.approvedTab
                : wa.rejectedTab,
            value: formatNumberLatin(rows.length, 0),
            highlight: activeTab === "PENDING" && rows.length > 0,
          },
        ]}
      />

      {loading ? (
        <CardsSkeleton count={2} />
      ) : error ? (
        <ErrorState
          message={error}
          retryLabel={t.common.retry}
          onRetry={() => void fetchApplications()}
        />
      ) : rows.length === 0 ? (
        <EmptyState
          icon={<IdCard size={20} strokeWidth={1.75} />}
          title={wa.emptyTitle}
          description={wa.emptyDesc}
        />
      ) : (
        <div className="grid grid-cols-1 gap-5">
          {rows.map((app) => {
            const detail = detailsById[app.id];
            const statusLabel =
              app.status === "APPROVED"
                ? wa.approvedTab
                : app.status === "REJECTED"
                ? wa.rejectedTab
                : wa.pendingTab;
            const statusTone =
              app.status === "APPROVED"
                ? "active"
                : app.status === "REJECTED"
                ? "failed"
                : "lowStock";

            return (
              <AdminCard key={app.id} noPadding className="overflow-hidden">
                <div className="grid grid-cols-1 lg:grid-cols-12">
                  {/* Details + Actions */}
                  <div className="lg:col-span-7 p-6 space-y-4">
                    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[#E8E8E8] pb-3.5">
                      <div>
                        <div className="flex flex-wrap items-center gap-2.5">
                          <h3 className="text-lg font-extrabold text-[#111111]">
                            {app.fullName}
                          </h3>
                          <StatusChip label={statusLabel} tone={statusTone} />
                          {app.walletStatus && (
                            <StatusChip
                              label={`${wa.walletStatus}: ${app.walletStatus}`}
                              tone={
                                app.walletStatus === "ACTIVE"
                                  ? "active"
                                  : app.walletStatus === "SUSPENDED"
                                  ? "lowStock"
                                  : "inactive"
                              }
                            />
                          )}
                        </div>
                        <p className="text-xs text-[#6B6B6B] mt-0.5">
                          {formatRelativeTime(app.submittedAt, locale)} ·{" "}
                          {formatCairoDateTime(app.submittedAt, locale)}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-xs">
                      <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-3.5 space-y-1.5">
                        <p className="font-bold uppercase text-[#6B6B6B]">{wa.applicant}</p>
                        <p dir="ltr" className="font-semibold text-[#111111]">
                          {app.phone}
                        </p>
                        {detail?.userEmail && (
                          <p dir="ltr" className="text-[#6B6B6B]">
                            {detail.userEmail}
                          </p>
                        )}
                        <p className="text-[#6B6B6B]">
                          {wa.nationalId}:{" "}
                          <span dir="ltr" className="font-bold text-[#111111] tabular-nums">
                            {detail?.nationalId || app.nationalIdMasked}
                          </span>
                        </p>
                        {detail?.dateOfBirth && (
                          <p className="text-[#6B6B6B]">
                            {wa.dob}:{" "}
                            <span dir="ltr" className="font-semibold text-[#111111]">
                              {formatCairoDate(detail.dateOfBirth, locale)}
                            </span>
                          </p>
                        )}
                      </div>

                      <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-3.5 space-y-1.5">
                        <p className="font-bold uppercase text-[#6B6B6B]">{wa.address}</p>
                        {detail ? (
                          <>
                            <p className="font-semibold text-[#111111]">
                              {detail.governorate} · {detail.area}
                            </p>
                            <p className="text-[#6B6B6B]">{detail.street}</p>
                          </>
                        ) : (
                          <p className="text-[#6B6B6B]">—</p>
                        )}
                        {app.rejectionReason && (
                          <p className="text-[#ED1C24] font-semibold pt-1">
                            {app.rejectionReason}
                          </p>
                        )}
                      </div>
                    </div>

                    {/* Actions */}
                    <div className="flex flex-wrap items-center gap-3 pt-1">
                      {(app.status === "PENDING" || app.walletStatus === "SUSPENDED") && (
                        <button
                          type="button"
                          disabled={actionLoadingId === app.id}
                          onClick={() => void handleReview(app.id, "APPROVE")}
                          className="inline-flex items-center gap-2 px-5 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] min-h-[44px] disabled:opacity-50 cursor-pointer"
                        >
                          <Check size={16} strokeWidth={1.75} />
                          <span>{wa.approve}</span>
                        </button>
                      )}

                      {!app.walletStatus && app.status !== "REJECTED" && (
                        <button
                          type="button"
                          disabled={actionLoadingId === app.id}
                          onClick={() => {
                            setRejectTarget(app);
                            setRejectionReason("");
                          }}
                          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#ED1C24] text-[#ED1C24] text-sm font-semibold rounded-[10px] min-h-[44px] cursor-pointer"
                        >
                          <X size={16} strokeWidth={1.75} />
                          <span>{wa.reject}</span>
                        </button>
                      )}

                      {app.walletStatus === "ACTIVE" && (
                        <button
                          type="button"
                          disabled={actionLoadingId === app.id}
                          onClick={() => {
                            setSuspendTarget(app);
                            setSuspendReason("");
                          }}
                          className="inline-flex items-center gap-2 px-4 py-2.5 bg-white border border-[#E8E8E8] hover:border-[#ED1C24] text-[#111111] text-sm font-semibold rounded-[10px] min-h-[44px] cursor-pointer"
                        >
                          <ShieldAlert size={16} strokeWidth={1.75} />
                          <span>{wa.suspend}</span>
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Side-by-side Front & Back Private ID Thumbnails */}
                  <div className="lg:col-span-5 bg-[#FAFAFA] border-t lg:border-t-0 lg:border-s border-[#E8E8E8] p-5 flex flex-col justify-center gap-3">
                    <div className="grid grid-cols-2 gap-3">
                      {[
                        { label: wa.frontPhoto, src: detail?.frontUrl || null },
                        { label: wa.backPhoto, src: detail?.backUrl || null },
                      ].map((photo) => (
                        <div key={photo.label} className="space-y-1.5">
                          <p className="text-[11px] font-bold uppercase text-[#6B6B6B]">
                            {photo.label}
                          </p>
                          {photo.src ? (
                            <button
                              type="button"
                              onClick={() =>
                                setPreviewImage({ src: photo.src!, alt: photo.label })
                              }
                              className="relative w-full aspect-[85.6/54] rounded-xl overflow-hidden border border-[#E8E8E8] bg-white group cursor-pointer"
                            >
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={photo.src}
                                alt={photo.label}
                                className="w-full h-full object-cover"
                              />
                              <span className="absolute bottom-1.5 end-1.5 inline-flex items-center gap-1 px-2 py-0.5 rounded-[8px] bg-[#111111]/80 text-white text-[10px] font-semibold">
                                <ZoomIn size={12} strokeWidth={1.75} />
                                <span>{wa.enlarge}</span>
                              </span>
                            </button>
                          ) : (
                            <div className="w-full aspect-[85.6/54] rounded-xl border border-[#E8E8E8] bg-white flex items-center justify-center text-xs text-[#6B6B6B]">
                              —
                            </div>
                          )}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              </AdminCard>
            );
          })}
        </div>
      )}

      {/* Reject Reason Modal */}
      {rejectTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold text-[#111111]">
                {wa.rejectTitle} ({rejectTarget.fullName})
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
                if (rejectionReason.trim().length < 5) return;
                void handleReview(rejectTarget.id, "REJECT", rejectionReason.trim());
              }}
              className="space-y-4"
            >
              <div>
                <label className="block text-xs font-semibold text-[#111111] mb-1">
                  {wa.rejectReasonLabel}
                </label>
                <textarea
                  rows={3}
                  required
                  minLength={5}
                  value={rejectionReason}
                  onChange={(e) => setRejectionReason(e.target.value)}
                  placeholder={wa.rejectPlaceholder}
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
                  disabled={
                    rejectionReason.trim().length < 5 || actionLoadingId === rejectTarget.id
                  }
                  className="px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-sm font-semibold disabled:opacity-50"
                >
                  {wa.confirmReject}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Suspend Modal */}
      {suspendTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold text-[#111111]">
                {wa.suspendTitle} ({suspendTarget.fullName})
              </h3>
              <button
                type="button"
                onClick={() => setSuspendTarget(null)}
                className="w-8 h-8 rounded-[8px] flex items-center justify-center text-[#6B6B6B]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void handleReview(
                  suspendTarget.id,
                  "SUSPEND",
                  suspendReason.trim() || undefined
                );
              }}
              className="space-y-4"
            >
              <div>
                <textarea
                  rows={3}
                  value={suspendReason}
                  onChange={(e) => setSuspendReason(e.target.value)}
                  placeholder={wa.suspendPlaceholder}
                  className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2 border-t border-[#E8E8E8]">
                <button
                  type="button"
                  onClick={() => setSuspendTarget(null)}
                  className="px-4 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  disabled={actionLoadingId === suspendTarget.id}
                  className="px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-sm font-semibold disabled:opacity-50"
                >
                  {wa.confirmSuspend}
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
          <div className="relative max-w-4xl w-full max-h-[85dvh] flex items-center justify-center">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={previewImage.src}
              alt={previewImage.alt}
              className="max-w-full max-h-[85dvh] object-contain rounded-xl"
            />
          </div>
        </div>
      )}
    </div>
  );
}
