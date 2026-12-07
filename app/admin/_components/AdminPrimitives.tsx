"use client";

import React from "react";
import { STATUS_CHIP_CLASSES, type AdminTone } from "@/lib/admin/tokens";
import { AlertCircle, RefreshCw, Inbox, X } from "lucide-react";

export function AdminCard({
  children,
  className = "",
  noPadding = false,
}: {
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) {
  return (
    <div
      className={`bg-white border border-[#E8E8E8] rounded-2xl ${
        noPadding ? "" : "p-5 sm:p-6"
      } ${className}`}
    >
      {children}
    </div>
  );
}

export function StatusChip({
  label,
  tone = "neutral",
  className = "",
}: {
  label: string;
  tone?: AdminTone;
  className?: string;
}) {
  return (
    <span
      className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase tracking-wide whitespace-nowrap ${STATUS_CHIP_CLASSES[tone]} ${className}`}
    >
      {label}
    </span>
  );
}

export function resolveOrderTone(status: string): AdminTone {
  switch (status) {
    case "DELIVERED":
    case "PAID":
    case "ACTIVE":
    case "SENT":
    case "CONVERTED":
      return "active";
    case "PENDING":
    case "CONFIRMED":
    case "PREPARING":
    case "READY":
    case "OUT_FOR_DELIVERY":
    case "PROCESSING":
    case "QUEUED":
    case "LOW_STOCK":
    case "IN_REVIEW":
    case "NEW":
      return "lowStock";
    case "FAILED":
    case "CANCELLED":
    case "REJECTED":
    case "BOUNCED":
    case "OUT_OF_STOCK":
      return "failed";
    default:
      return "inactive";
  }
}

export function TableSkeleton({ rows = 6, cols = 6 }: { rows?: number; cols?: number }) {
  return (
    <div className="bg-white border border-[#E8E8E8] rounded-2xl overflow-hidden animate-pulse">
      <div className="border-b border-[#E8E8E8] bg-[#FAFAFA] px-5 py-3.5 grid gap-4" style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}>
        {Array.from({ length: cols }).map((_, idx) => (
          <div key={idx} className="h-3.5 bg-[#E8E8E8] rounded" />
        ))}
      </div>
      <div className="divide-y divide-[#E8E8E8]">
        {Array.from({ length: rows }).map((_, rIdx) => (
          <div
            key={rIdx}
            className="px-5 py-4 grid gap-4 items-center"
            style={{ gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))` }}
          >
            {Array.from({ length: cols }).map((_, cIdx) => (
              <div
                key={cIdx}
                className={`h-4 bg-[#F2F2F2] rounded ${cIdx === 0 ? "w-3/4" : "w-5/6"}`}
              />
            ))}
          </div>
        ))}
      </div>
    </div>
  );
}

export function CardsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 animate-pulse">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-white border border-[#E8E8E8] rounded-2xl p-5 space-y-3">
          <div className="h-3.5 w-24 bg-[#EAEAEA] rounded" />
          <div className="h-7 w-28 bg-[#E5E5E5] rounded" />
          <div className="h-3 w-32 bg-[#F2F2F2] rounded" />
        </div>
      ))}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  actionLabel,
  onAction,
  icon,
}: {
  title: string;
  description?: string;
  actionLabel?: string;
  onAction?: () => void;
  icon?: React.ReactNode;
}) {
  return (
    <div className="bg-white border border-[#E8E8E8] rounded-2xl px-6 py-12 text-center flex flex-col items-center justify-center">
      <div className="w-12 h-12 rounded-xl bg-[#FAFAFA] border border-[#E8E8E8] text-[#6B6B6B] flex items-center justify-center mb-4">
        {icon || <Inbox size={20} strokeWidth={1.75} />}
      </div>
      <h3 className="text-base font-bold text-[#111111]">{title}</h3>
      {description && (
        <p className="text-sm text-[#6B6B6B] mt-1 max-w-md">{description}</p>
      )}
      {actionLabel && onAction && (
        <button
          type="button"
          onClick={onAction}
          className="mt-5 px-4 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] transition-colors min-h-[44px]"
        >
          {actionLabel}
        </button>
      )}
    </div>
  );
}

export function ErrorState({
  message,
  retryLabel,
  onRetry,
}: {
  message: string;
  retryLabel: string;
  onRetry: () => void;
}) {
  return (
    <div className="bg-white border border-[#ED1C24] rounded-2xl px-6 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 rounded-[10px] bg-[#ED1C24]/10 text-[#ED1C24] flex items-center justify-center shrink-0">
          <AlertCircle size={18} strokeWidth={1.75} />
        </div>
        <div>
          <p className="text-sm font-bold text-[#111111]">{message}</p>
        </div>
      </div>
      <button
        type="button"
        onClick={onRetry}
        className="inline-flex items-center justify-center gap-2 px-4 py-2.5 bg-white border border-[#E8E8E8] hover:bg-[#FAFAFA] text-[#111111] text-sm font-semibold rounded-[10px] transition-colors shrink-0 min-h-[44px]"
      >
        <RefreshCw size={16} strokeWidth={1.75} />
        <span>{retryLabel}</span>
      </button>
    </div>
  );
}

export function SummaryStrip({
  items,
}: {
  items: Array<{ label: string; value: string | number; highlight?: boolean }>;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {items.map((item, idx) => (
        <div
          key={idx}
          className={`bg-white border rounded-xl px-4 py-3 flex flex-col justify-between ${
            item.highlight ? "border-[#ED1C24]" : "border-[#E8E8E8]"
          }`}
        >
          <span className="text-xs font-semibold text-[#6B6B6B]">{item.label}</span>
          <span className="text-lg font-extrabold text-[#111111] tabular-nums mt-1">
            {item.value}
          </span>
        </div>
      ))}
    </div>
  );
}

export function BottomSheet({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-2xl border border-[#E8E8E8] max-h-[85dvh] flex flex-col overflow-hidden pb-[env(safe-area-inset-bottom)]"
      >
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#E8E8E8]">
          <h3 className="text-base font-bold text-[#111111]">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            className="w-10 h-10 rounded-[10px] flex items-center justify-center text-[#6B6B6B] hover:bg-[#FAFAFA] hover:text-[#111111]"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>
        <div className="p-4 overflow-y-auto space-y-2">{children}</div>
      </div>
    </div>
  );
}

export function UnsavedChangesBar({
  visible,
  label,
  saveLabel,
  discardLabel,
  saving,
  onSave,
  onDiscard,
}: {
  visible: boolean;
  label: string;
  saveLabel: string;
  discardLabel: string;
  saving?: boolean;
  onSave: () => void;
  onDiscard: () => void;
}) {
  if (!visible) return null;
  return (
    <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-6 z-40 sm:w-auto">
      <div className="bg-[#111111] text-white rounded-2xl px-5 py-3 border border-[#E8E8E8] flex flex-wrap items-center justify-between gap-4">
        <span className="text-sm font-semibold">{label}</span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onDiscard}
            disabled={saving}
            className="px-3.5 py-2 rounded-[10px] text-xs font-semibold border border-white/25 text-white hover:bg-white/10 transition-colors min-h-[40px]"
          >
            {discardLabel}
          </button>
          <button
            type="button"
            onClick={onSave}
            disabled={saving}
            className="px-4 py-2 rounded-[10px] text-xs font-semibold bg-[#ED1C24] hover:bg-[#D3161D] text-white transition-colors min-h-[40px] disabled:opacity-50"
          >
            {saving ? "..." : saveLabel}
          </button>
        </div>
      </div>
    </div>
  );
}
