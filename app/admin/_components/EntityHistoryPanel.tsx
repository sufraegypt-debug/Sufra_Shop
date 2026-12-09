"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAdmin } from "./AdminProvider";
import { AdminCard, EmptyState, ErrorState, TableSkeleton } from "./AdminPrimitives";
import { formatCairoDateTime, formatRelativeTime } from "@/lib/admin/format";
import { History } from "lucide-react";

interface AuditEntry {
  id: string;
  adminName: string;
  adminEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  diffs: Array<{ field: string; before: unknown; after: unknown }>;
  ip: string | null;
  createdAt: string;
}

function renderVal(val: unknown): string {
  if (val === null || val === undefined) return "—";
  if (typeof val === "object") return JSON.stringify(val);
  return String(val);
}

export default function EntityHistoryPanel({
  entityType,
  entityId,
}: {
  entityType: "PRODUCT" | "INGREDIENT" | "USER" | "ORDER" | "EMAIL_TEMPLATE";
  entityId: string;
}) {
  const { locale, t } = useAdmin();
  const isRtl = locale === "ar";
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadHistory = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        entityType,
        entityId,
        limit: "50",
      });
      const res = await fetch(`/api/v1/admin/audit?${params.toString()}`);
      const json = await res.json();
      if (json.success) {
        setEntries(json.data);
      } else {
        setError(json.message || t.common.loadError);
      }
    } catch {
      setError(t.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [entityType, entityId, t.common.loadError]);

  useEffect(() => {
    if (!entityId) return;
    let active = true;
    const params = new URLSearchParams({ entityType, entityId, limit: "50" });
    fetch(`/api/v1/admin/audit?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        if (json.success) {
          setEntries(json.data);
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
  }, [entityType, entityId, t.common.loadError]);

  if (loading) return <TableSkeleton rows={4} cols={4} />;
  if (error) {
    return (
      <ErrorState message={error} retryLabel={t.common.retry} onRetry={loadHistory} />
    );
  }
  if (entries.length === 0) {
    return (
      <EmptyState
        icon={<History size={20} strokeWidth={1.75} />}
        title={isRtl ? "لا يوجد سجل تعديلات بعد" : "No changes recorded yet"}
        description={
          isRtl
            ? "سيتم تسجيل كل تعديل في الأسعار أو البيانات أو المخزون هنا تلقائياً."
            : "Every price, stock, or status change on this record will appear here automatically."
        }
      />
    );
  }

  return (
    <div className="space-y-3">
      {entries.map((entry) => (
        <AdminCard key={entry.id} className="space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8E8E8] pb-2.5">
            <div className="flex items-center gap-2.5">
              <span className="px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase bg-[#ED1C24]/10 text-[#ED1C24] border border-[#ED1C24]/25">
                {entry.action}
              </span>
              <span className="text-sm font-bold text-[#111111]">{entry.adminName}</span>
              {entry.adminEmail && (
                <span className="text-xs text-[#6B6B6B]">({entry.adminEmail})</span>
              )}
            </div>
            <div className="text-xs text-[#6B6B6B] text-end">
              <span>{formatRelativeTime(entry.createdAt, locale)}</span>
              <span className="mx-1.5">·</span>
              <span dir="ltr" className="tabular-nums">
                {formatCairoDateTime(entry.createdAt, locale)}
              </span>
            </div>
          </div>

          {entry.diffs.length > 0 ? (
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-[13px]">
                <thead>
                  <tr className="text-[11px] font-bold uppercase text-[#6B6B6B] border-b border-[#E8E8E8]">
                    <th className="py-2 pe-4 text-start">{isRtl ? "الحقل" : "Field"}</th>
                    <th className="py-2 pe-4 text-start">{isRtl ? "قبل" : "Before"}</th>
                    <th className="py-2 text-start">{isRtl ? "بعد" : "After"}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E8]">
                  {entry.diffs.map((d) => (
                    <tr key={d.field}>
                      <td className="py-2 pe-4 font-semibold text-[#111111] whitespace-nowrap">
                        {d.field}
                      </td>
                      <td className="py-2 pe-4 text-[#6B6B6B] break-all">
                        {renderVal(d.before)}
                      </td>
                      <td className="py-2 text-[#111111] font-semibold break-all">
                        {renderVal(d.after)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <p className="text-xs text-[#6B6B6B]">
              {isRtl ? "عملية مسجلة بدون تغيير حقول فرعية." : "Event recorded."}
            </p>
          )}
        </AdminCard>
      ))}
    </div>
  );
}
