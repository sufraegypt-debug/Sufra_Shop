"use client";

import React, { useState } from "react";
import { AlertTriangle, Archive, Trash2, X } from "lucide-react";
import type { AdminLocale } from "@/lib/admin/format";

interface TypedDeleteModalProps {
  isOpen: boolean;
  onClose: () => void;
  locale: AdminLocale;
  entityName: string;
  entityTypeLabel: string;
  expectedConfirmation: string; // e.g. product name / "DELETE" / "DELETE 3"
  blockedReasonEn?: string | null;
  blockedReasonAr?: string | null;
  blocked?: boolean;
  removedItemsSummary: string[];
  loading?: boolean;
  error?: string | null;
  onArchive?: () => Promise<void>;
  onHardDelete: (typedText: string, adminPassword: string) => Promise<void>;
}

export default function TypedDeleteModal({
  isOpen,
  onClose,
  locale,
  entityName,
  entityTypeLabel,
  expectedConfirmation,
  blockedReasonEn,
  blockedReasonAr,
  blocked = false,
  removedItemsSummary,
  loading = false,
  error = null,
  onArchive,
  onHardDelete,
}: TypedDeleteModalProps) {
  const isRtl = locale === "ar";
  const [typedText, setTypedText] = useState("");
  const [password, setPassword] = useState("");

  if (!isOpen) return null;

  const isConfirmationMatch =
    typedText.trim() === expectedConfirmation ||
    typedText.trim() === entityName ||
    typedText.trim() === "DELETE";

  const canSubmit = !blocked && isConfirmationMatch && password.trim().length > 0 && !loading;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
      onClick={onClose}
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="bg-white border border-[#E8E8E8] rounded-2xl max-w-lg w-full p-6 space-y-4"
      >
        <div className="flex items-start justify-between border-b border-[#E8E8E8] pb-3.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#ED1C24]/10 text-[#ED1C24] flex items-center justify-center shrink-0">
              {blocked ? (
                <AlertTriangle size={18} strokeWidth={1.75} />
              ) : (
                <Trash2 size={18} strokeWidth={1.75} />
              )}
            </div>
            <div>
              <h3 className="text-base font-bold text-[#111111]">
                {blocked
                  ? isRtl
                    ? `لا يمكن حذف ${entityTypeLabel}`
                    : `Cannot permanently delete ${entityTypeLabel}`
                  : isRtl
                  ? `حذف نهائي: ${entityName}`
                  : `Permanently delete ${entityName}`}
              </h3>
              <p className="text-xs text-[#6B6B6B]">{entityName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#6B6B6B] hover:bg-[#FAFAFA]"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        {error && (
          <div className="p-3 rounded-[10px] border border-[#ED1C24] text-xs font-semibold text-[#ED1C24]">
            {error}
          </div>
        )}

        {blocked ? (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#FFEB3B]/25 border border-[#FFEB3B] p-4 text-sm text-[#111111]">
              <p className="font-bold">
                {isRtl ? blockedReasonAr || blockedReasonEn : blockedReasonEn}
              </p>
              <p className="text-xs text-[#6B6B6B] mt-1">
                {isRtl
                  ? "لحماية سجل الطلبات وتقارير الإيرادات، يمكنك أرشفة السجل بدلاً من حذفه ويمكن استعادته في أي وقت."
                  : "Order history and revenue records require keeping this item. You can archive it instead and restore it anytime from Trash."}
              </p>
            </div>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white text-sm font-semibold text-[#111111]"
              >
                {isRtl ? "إلغاء" : "Cancel"}
              </button>
              {onArchive && (
                <button
                  type="button"
                  disabled={loading}
                  onClick={onArchive}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#111111] hover:bg-black text-white text-sm font-semibold disabled:opacity-50"
                >
                  <Archive size={16} strokeWidth={1.75} />
                  <span>{isRtl ? "أرشفة بدلاً من الحذف" : "Archive instead"}</span>
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-[#FAFAFA] border border-[#E8E8E8] p-3.5 space-y-1.5">
              <p className="text-xs font-bold uppercase text-[#6B6B6B]">
                {isRtl ? "ما سيتم حذفه نهائياً:" : "Records to be permanently removed:"}
              </p>
              <ul className="list-disc ps-5 text-xs text-[#111111] space-y-1">
                {removedItemsSummary.map((line, idx) => (
                  <li key={idx}>{line}</li>
                ))}
              </ul>
              <p className="text-[11px] text-[#6B6B6B] pt-1">
                {isRtl
                  ? "سيتم حفظ نسخة كاملة بصيغة JSON في سجل النشاط قبل الحذف."
                  : "A full JSON snapshot will be recorded in the Activity Log before deletion."}
              </p>
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1.5">
                {isRtl
                  ? `اكتب "${expectedConfirmation}" للتأكيد:`
                  : `Type "${expectedConfirmation}" to confirm:`}
              </label>
              <input
                type="text"
                autoFocus
                value={typedText}
                onChange={(e) => setTypedText(e.target.value)}
                placeholder={expectedConfirmation}
                className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm text-[#111111] focus:outline-none focus:border-[#ED1C24]"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-[#111111] mb-1.5">
                {isRtl ? "كلمة مرور حسابك *" : "Admin password *"}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm text-[#111111] focus:outline-none focus:border-[#ED1C24]"
              />
            </div>

            <div className="flex justify-end gap-3 pt-2 border-t border-[#E8E8E8]">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white text-sm font-semibold text-[#111111]"
              >
                {isRtl ? "إلغاء" : "Cancel"}
              </button>
              <button
                type="button"
                disabled={!canSubmit}
                onClick={() => onHardDelete(typedText.trim(), password)}
                className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold disabled:opacity-40 transition-colors"
              >
                <Trash2 size={16} strokeWidth={1.75} />
                <span>{isRtl ? "حذف نهائي" : "Delete permanently"}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
