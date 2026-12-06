"use client";

import React, { useState } from "react";
import { Lock, X } from "lucide-react";

interface AdminReAuthModalProps {
  isOpen: boolean;
  title?: string;
  actionDescription?: string;
  onConfirm: (password: string) => Promise<void>;
  onClose: () => void;
  loading?: boolean;
  error?: string | null;
}

export default function AdminReAuthModal({
  isOpen,
  title = "Re-authentication Required",
  actionDescription = "This is a high-risk action. Please re-enter your admin password to confirm.",
  onConfirm,
  onClose,
  loading = false,
  error = null,
}: AdminReAuthModalProps) {
  const [password, setPassword] = useState("");
  const [internalError, setInternalError] = useState<string | null>(null);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setInternalError(null);
    if (!password) {
      setInternalError("Password is required.");
      return;
    }
    try {
      await onConfirm(password);
      setPassword("");
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Invalid password.";
      setInternalError(msg);
    }
  };

  const handleClose = () => {
    setPassword("");
    setInternalError(null);
    onClose();
  };

  const activeError = error || internalError;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="bg-white rounded-2xl max-w-md w-full p-6 space-y-4 border border-[#E8E8E8]">
        <div className="flex items-start justify-between border-b border-[#E8E8E8] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-[10px] bg-[#ED1C24]/10 text-[#ED1C24] flex items-center justify-center shrink-0">
              <Lock size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#111111]">{title}</h3>
              <p className="text-xs text-[#6B6B6B]">Security Check</p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close"
            className="w-8 h-8 rounded-[10px] flex items-center justify-center text-[#6B6B6B] hover:bg-[#FAFAFA] hover:text-[#111111] transition-colors"
          >
            <X size={18} strokeWidth={1.75} />
          </button>
        </div>

        <p className="text-sm text-[#6B6B6B] leading-relaxed">{actionDescription}</p>

        {activeError && (
          <div className="bg-white text-[#ED1C24] p-3 rounded-[10px] text-xs font-semibold border border-[#ED1C24]">
            {activeError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-[#111111] uppercase mb-1.5">
              Admin Password *
            </label>
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your admin password"
              className="w-full px-3.5 py-2.5 border border-[#E8E8E8] rounded-[10px] text-sm text-[#111111] bg-white focus:outline-none focus:border-[#ED1C24]"
            />
          </div>

          <div className="flex justify-end gap-3 pt-3 border-t border-[#E8E8E8]">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 border border-[#E8E8E8] bg-white rounded-[10px] text-sm font-semibold text-[#111111] hover:bg-[#FAFAFA] transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-[#ED1C24] text-white rounded-[10px] text-sm font-semibold hover:bg-[#D3161D] disabled:opacity-50 transition-colors"
            >
              {loading ? "Verifying..." : "Confirm & Execute"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
