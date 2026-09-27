"use client";

import React, { useState } from "react";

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
    } catch (err: any) {
      setInternalError(err.message || "Invalid password.");
    }
  };

  const handleClose = () => {
    setPassword("");
    setInternalError(null);
    onClose();
  };

  const activeError = error || internalError;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4">
      <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-2xl space-y-4 border border-red-100">
        <div className="flex items-center space-x-3 text-red-600 border-b border-gray-100 pb-3">
          <span className="text-2xl">🔒</span>
          <div>
            <h3 className="text-lg font-bold text-gray-900">{title}</h3>
            <p className="text-xs text-gray-500">Security Check</p>
          </div>
        </div>

        <p className="text-sm text-gray-600 font-medium leading-relaxed">{actionDescription}</p>

        {activeError && (
          <div className="bg-red-50 text-red-700 p-3 rounded-lg text-xs font-semibold border border-red-200">
            {activeError}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
              Admin Password *
            </label>
            <input
              type="password"
              required
              autoFocus
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your admin password"
              className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#E52829]"
            />
          </div>

          <div className="flex justify-end space-x-3 pt-3 border-t border-gray-100">
            <button
              type="button"
              onClick={handleClose}
              className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="px-4 py-2 bg-[#E52829] text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50 transition-colors shadow-xs"
            >
              {loading ? "Verifying..." : "Confirm & Execute"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
