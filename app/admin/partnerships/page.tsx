"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useSearchParams } from "next/navigation";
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
import { formatCairoDateTime, formatNumberLatin } from "@/lib/admin/format";
import { canManageOrders } from "@/lib/admin/roles";
import { Handshake, Eye, X } from "lucide-react";

interface PartnershipRequest {
  id: string;
  partnershipTypeKey: string;
  partnershipType?: { name: string };
  organizationName: string;
  industry: string | null;
  organizationSize: string | null;
  organizationWebsite: string | null;
  contactName: string;
  jobTitle: string | null;
  email: string;
  phone: string;
  city: string | null;
  message: string | null;
  status: string;
  createdAt: string;
}

const PARTNERSHIP_STATUSES = [
  "NEW",
  "IN_REVIEW",
  "CONTACTED",
  "QUALIFIED",
  "CONVERTED",
  "REJECTED",
  "CLOSED",
];

function AdminPartnershipsInner() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageOrders(user.role);
  const searchParams = useSearchParams();

  const [requests, setRequests] = useState<PartnershipRequest[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, totalPages: 1, totalCount: 0 });
  const [statusFilter, setStatusFilter] = useState(searchParams.get("status") || "");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedRequest, setSelectedRequest] = useState<PartnershipRequest | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchRequests = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: String(page), limit: "25" });
        if (statusFilter) params.set("status", statusFilter);

        const res = await fetch(`/api/v1/admin/partnership-requests?${params.toString()}`);
        const json = await res.json();
        if (json.success) {
          setRequests(json.data);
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
    [statusFilter, t.common.loadError]
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchRequests(1);
    });
    return () => {
      active = false;
    };
  }, [fetchRequests]);

  const handleStatusChange = async (id: string, newStatus: string) => {
    setUpdatingId(id);
    try {
      const res = await fetch(`/api/v1/admin/partnership-requests/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: newStatus }),
      });
      const json = await res.json();
      if (json.success) {
        setRequests((prev) => prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r)));
        if (selectedRequest?.id === id) {
          setSelectedRequest({ ...selectedRequest, status: newStatus });
        }
        pushToast({ variant: "success", title: isRtl ? "تم تحديث الحالة" : "Status updated" });
      } else {
        pushToast({ variant: "error", title: json.message || "Error" });
      }
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.partnerships}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "مراجعة ومتابعة طلبات الشراكة المؤسسية والجامعات."
              : "Review and track B2B, university, and corporate partnership inquiries."}
          </p>
        </div>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
        >
          <option value="">{t.common.all}</option>
          {PARTNERSHIP_STATUSES.map((s) => (
            <option key={s} value={s}>
              {(t.statuses as Record<string, string>)[s] || s}
            </option>
          ))}
        </select>
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "إجمالي الطلبات" : "Total Requests", value: formatNumberLatin(pagination.totalCount, 0) },
          {
            label: t.statuses.NEW,
            value: formatNumberLatin(requests.filter((r) => r.status === "NEW").length, 0),
          },
          {
            label: t.statuses.CONVERTED,
            value: formatNumberLatin(requests.filter((r) => r.status === "CONVERTED").length, 0),
          },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t.common.retry} onRetry={() => fetchRequests(1)} />
      ) : requests.length === 0 ? (
        <EmptyState icon={<Handshake size={20} strokeWidth={1.75} />} title={t.common.noData} />
      ) : (
        <AdminCard noPadding className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-start border-collapse text-[13px]">
              <thead>
                <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                  <th className="px-4 py-3 text-start">{isRtl ? "الجهة" : "Organization"}</th>
                  <th className="px-4 py-3 text-start">{isRtl ? "المسؤول" : "Contact"}</th>
                  <th className="px-4 py-3 text-start">{isRtl ? "النوع" : "Type"}</th>
                  <th className="px-4 py-3 text-start">{t.common.status}</th>
                  <th className="px-4 py-3 text-start">{t.overview.time}</th>
                  <th className="px-4 py-3 text-end">{t.common.actions}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E8E8E8]">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-[#FAFAFA]">
                    <td className="px-4 py-3 font-bold text-[#111111]">
                      {r.organizationName}
                      {r.city && <p className="text-xs font-normal text-[#6B6B6B]">{r.city}</p>}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-semibold text-[#111111]">{r.contactName}</p>
                      <p className="text-xs text-[#6B6B6B]">{r.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6B6B6B]">
                      {r.partnershipType?.name || r.partnershipTypeKey}
                    </td>
                    <td className="px-4 py-3">
                      {canEdit ? (
                        <select
                          disabled={updatingId === r.id}
                          value={r.status}
                          onChange={(e) => handleStatusChange(r.id, e.target.value)}
                          className="px-2.5 py-1.5 border border-[#E8E8E8] rounded-[8px] text-xs font-semibold bg-white"
                        >
                          {PARTNERSHIP_STATUSES.map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      ) : (
                        <StatusChip label={r.status} tone={resolveOrderTone(r.status)} />
                      )}
                    </td>
                    <td className="px-4 py-3 text-xs text-[#6B6B6B] whitespace-nowrap">
                      {formatCairoDateTime(r.createdAt, locale)}
                    </td>
                    <td className="px-4 py-3 text-end">
                      <button
                        type="button"
                        onClick={() => setSelectedRequest(r)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] text-xs font-semibold"
                      >
                        <Eye size={13} strokeWidth={1.75} />
                        <span>{t.common.viewDetails}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </AdminCard>
      )}

      {selectedRequest && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setSelectedRequest(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-[#E8E8E8] rounded-2xl max-w-lg w-full p-6 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold text-[#111111]">
                {selectedRequest.organizationName}
              </h3>
              <button type="button" onClick={() => setSelectedRequest(null)}>
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
            <div className="space-y-2 text-xs">
              <p>
                <strong>Contact:</strong> {selectedRequest.contactName}{" "}
                {selectedRequest.jobTitle ? `(${selectedRequest.jobTitle})` : ""}
              </p>
              <p>
                <strong>Email / Phone:</strong> {selectedRequest.email} · {selectedRequest.phone}
              </p>
              <p>
                <strong>Industry / Size:</strong> {selectedRequest.industry || "—"} ·{" "}
                {selectedRequest.organizationSize || "—"}
              </p>
              {selectedRequest.message && (
                <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-3 mt-2">
                  {selectedRequest.message}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminPartnershipsPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={5} cols={6} />}>
      <AdminPartnershipsInner />
    </Suspense>
  );
}
