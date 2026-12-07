"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
  TableSkeleton,
} from "../_components/AdminPrimitives";
import { formatCairoDateTime, formatNumberLatin, formatRelativeTime } from "@/lib/admin/format";
import { History, ChevronDown, ChevronUp } from "lucide-react";

interface AuditRow {
  id: string;
  adminName: string;
  adminEmail: string | null;
  adminRole: string | null;
  action: string;
  entityType: string;
  entityId: string;
  diffs: Array<{ field: string; before: unknown; after: unknown }>;
  ip: string | null;
  createdAt: string;
}

export default function AdminActivityPage() {
  const { locale, t } = useAdmin();
  const isRtl = locale === "ar";

  const [logs, setLogs] = useState<AuditRow[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 25, totalPages: 1, totalCount: 0 });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [entityType, setEntityType] = useState("");
  const [actionFilter, setActionFilter] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");

  const fetchLogs = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams({ page: String(page), limit: "25" });
        if (entityType) params.set("entityType", entityType);
        if (actionFilter.trim()) params.set("action", actionFilter.trim());
        if (fromDate) params.set("from", fromDate);
        if (toDate) params.set("to", toDate);

        const res = await fetch(`/api/v1/admin/audit?${params.toString()}`);
        const json = await res.json();
        if (json.success) {
          setLogs(json.data);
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
    [entityType, actionFilter, fromDate, toDate, t.common.loadError]
  );

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchLogs(1);
    });
    return () => {
      active = false;
    };
  }, [fetchLogs]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
          {t.nav.items.activity}
        </h1>
        <p className="text-sm text-[#6B6B6B] mt-0.5">
          {isRtl
            ? "سجل تدقيق إضافي غير قابل للتعديل أو الحذف لكل تغييرات الأسعار والمخزون والصلاحيات."
            : "Immutable append-only log of price changes, stock adjustments, orders, templates, and roles."}
        </p>
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "إجمالي السجلات المطابقة" : "Matching Events", value: formatNumberLatin(pagination.totalCount, 0) },
          { label: isRtl ? "الصفحة الحالية" : "Current Page", value: `${pagination.page} / ${pagination.totalPages}` },
        ]}
      />

      <AdminCard className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
          <select
            value={entityType}
            onChange={(e) => setEntityType(e.target.value)}
            className="h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
          >
            <option value="">{isRtl ? "كل الكيانات" : "All entities"}</option>
            <option value="PRODUCT">Product</option>
            <option value="INGREDIENT">Ingredient</option>
            <option value="CATEGORY">Category</option>
            <option value="ORDER">Order</option>
            <option value="PAYMENT">Payment / Wallet</option>
            <option value="USER">User</option>
            <option value="EMAIL_TEMPLATE">Email Template</option>
            <option value="SETTINGS">Settings</option>
          </select>

          <input
            type="search"
            value={actionFilter}
            onChange={(e) => setActionFilter(e.target.value)}
            placeholder={isRtl ? "تصفية باسم الإجراء..." : "Filter by action (e.g. PRICE, STOCK)..."}
            className="h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm"
          />

          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm"
          />

          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm"
          />
        </div>
      </AdminCard>

      {loading ? (
        <TableSkeleton rows={6} cols={5} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t.common.retry} onRetry={() => fetchLogs(pagination.page)} />
      ) : logs.length === 0 ? (
        <EmptyState
          icon={<History size={20} strokeWidth={1.75} />}
          title={t.common.noData}
        />
      ) : (
        <div className="space-y-3">
          {logs.map((row) => {
            const expanded = expandedId === row.id;
            return (
              <AdminCard key={row.id} className="p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <StatusChip label={row.action} tone="active" />
                    <span className="text-xs font-bold text-[#111111]">
                      {row.adminName}
                    </span>
                    <span className="text-xs text-[#6B6B6B]">
                      {row.entityType} · {row.entityId}
                    </span>
                  </div>
                  <div className="flex items-center gap-3 text-xs text-[#6B6B6B]">
                    <span>{formatRelativeTime(row.createdAt, locale)}</span>
                    <span dir="ltr" className="tabular-nums">
                      {formatCairoDateTime(row.createdAt, locale)}
                    </span>
                    <button
                      type="button"
                      onClick={() => setExpandedId(expanded ? null : row.id)}
                      className="p-1 rounded border border-[#E8E8E8]"
                    >
                      {expanded ? (
                        <ChevronUp size={15} strokeWidth={1.75} />
                      ) : (
                        <ChevronDown size={15} strokeWidth={1.75} />
                      )}
                    </button>
                  </div>
                </div>

                {expanded && row.diffs.length > 0 && (
                  <div className="pt-2 border-t border-[#E8E8E8] overflow-x-auto">
                    <table className="w-full text-start text-xs">
                      <thead>
                        <tr className="text-[#6B6B6B] font-bold uppercase border-b border-[#E8E8E8]">
                          <th className="py-1.5 pe-4 text-start">{isRtl ? "الحقل" : "Field"}</th>
                          <th className="py-1.5 pe-4 text-start">{isRtl ? "قبل" : "Before"}</th>
                          <th className="py-1.5 text-start">{isRtl ? "بعد" : "After"}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E8E8E8]">
                        {row.diffs.map((d) => (
                          <tr key={d.field}>
                            <td className="py-1.5 pe-4 font-semibold">{d.field}</td>
                            <td className="py-1.5 pe-4 text-[#6B6B6B] break-all">
                              {d.before === null ? "—" : JSON.stringify(d.before)}
                            </td>
                            <td className="py-1.5 font-semibold break-all">
                              {d.after === null ? "—" : JSON.stringify(d.after)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </AdminCard>
            );
          })}

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between pt-2">
              <span className="text-xs text-[#6B6B6B]">
                {t.common.pageOf
                  .replace("{page}", String(pagination.page))
                  .replace("{total}", String(pagination.totalPages))}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => fetchLogs(pagination.page - 1)}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40"
                >
                  {t.common.previous}
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => fetchLogs(pagination.page + 1)}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40"
                >
                  {t.common.next}
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
