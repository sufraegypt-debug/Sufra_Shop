"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";

interface PendingPayment {
  id: string;
  amount: number;
  currency: string;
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
  const [payments, setPayments] = useState<PendingPayment[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);
  const [rejectionReason, setRejectionReason] = useState<Record<string, string>>({});
  const [showRejectModal, setShowRejectModal] = useState<string | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchPendingPayments = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch("/api/v1/admin/payments/pending-verification");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setPayments(json.data);
      } else {
        setErrorMsg(json.message || "Failed to load pending verifications.");
      }
    } catch (err: any) {
      setErrorMsg("Network error loading pending payments.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPendingPayments();
  }, []);

  const handleVerify = async (paymentId: string, action: "APPROVE" | "REJECT") => {
    try {
      setActionLoadingId(paymentId);
      setErrorMsg(null);
      setSuccessMsg(null);

      const reason = rejectionReason[paymentId] || "";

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
        setSuccessMsg(json.message);
        setShowRejectModal(null);
        await fetchPendingPayments();
      } else {
        setErrorMsg(json.message || `Failed to ${action.toLowerCase()} payment.`);
      }
    } catch (err: any) {
      setErrorMsg(`Error executing payment verification: ${err.message}`);
    } finally {
      setActionLoadingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Pending E-Wallet Verifications
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Review manual screenshot transfers uploaded by customers and approve or reject orders.
          </p>
        </div>
        <button
          onClick={fetchPendingPayments}
          className="inline-flex items-center px-4 py-2 border border-gray-300 rounded-lg text-sm font-semibold text-gray-700 bg-white hover:bg-gray-50 shadow-2xs"
        >
          🔄 Refresh Queue
        </button>
      </div>

      {/* Global Banners */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-[#E52829] text-[#E52829] text-sm font-bold">
          {errorMsg}
        </div>
      )}
      {successMsg && (
        <div className="p-4 rounded-xl bg-green-50 border border-green-500 text-green-700 text-sm font-bold">
          {successMsg}
        </div>
      )}

      {/* Loading & Empty States */}
      {loading ? (
        <div className="py-20 text-center">
          <div className="inline-block animate-spin rounded-full h-8 w-8 border-4 border-[#E52829] border-t-transparent mb-3"></div>
          <p className="text-gray-500 text-sm font-medium">Loading verification queue...</p>
        </div>
      ) : payments.length === 0 ? (
        <div className="bg-white rounded-2xl border border-gray-200 p-12 text-center max-w-lg mx-auto shadow-2xs">
          <div className="w-16 h-16 bg-green-100 text-green-600 rounded-full flex items-center justify-center mx-auto mb-4 text-2xl">
            ✅
          </div>
          <h3 className="text-lg font-bold text-gray-900 mb-1">Queue is Empty</h3>
          <p className="text-sm text-gray-500">
            There are no pending e-wallet proof submissions requiring review right now.
          </p>
        </div>
      ) : (
        /* Queue Grid */
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {payments.map((p) => (
            <div
              key={p.id}
              className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-6"
            >
              {/* Header Info */}
              <div className="flex items-start justify-between border-b border-gray-100 pb-4">
                <div>
                  <div className="flex items-center space-x-2">
                    <span className="text-lg font-extrabold text-gray-900">
                      Order #{p.order.orderNumber}
                    </span>
                    <span className="bg-amber-100 text-amber-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase tracking-wider">
                      Pending Proof
                    </span>
                  </div>
                  <p className="text-xs text-gray-500 mt-0.5">
                    Submitted: {new Date(p.createdAt).toLocaleString()}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-xl font-extrabold text-[#E52829]">
                    {p.amount} EGP
                  </span>
                </div>
              </div>

              {/* Customer & Address Details */}
              <div className="grid grid-cols-2 gap-4 bg-gray-50 p-4 rounded-xl text-xs">
                <div>
                  <p className="font-bold text-gray-800 mb-1">Customer</p>
                  <p className="text-gray-900 font-semibold">{p.order.user.fullName}</p>
                  <p className="text-gray-500">{p.order.user.email}</p>
                  <p className="text-gray-500">{p.order.user.phone || p.order.address?.phone || "N/A"}</p>
                </div>
                <div>
                  <p className="font-bold text-gray-800 mb-1">Shipping Address</p>
                  <p className="text-gray-700">
                    {p.order.address ? `${p.order.address.street}, ${p.order.address.city}` : "No address specified"}
                  </p>
                  <p className="text-gray-500 mt-1">
                    Items: {p.order.items.map((i) => `${i.productName} (x${i.quantity})`).join(", ")}
                  </p>
                </div>
              </div>

              {/* Transfer Screenshot Proof */}
              <div>
                <p className="text-xs font-bold text-gray-700 mb-2">Proof Screenshot</p>
                {p.proofScreenshotUrl ? (
                  <div className="relative group w-full h-48 bg-gray-900 rounded-xl overflow-hidden flex items-center justify-center border border-gray-200">
                    <img
                      src={p.proofScreenshotUrl}
                      alt="Transfer Screenshot"
                      className="object-contain max-h-full max-w-full cursor-pointer transition-transform group-hover:scale-105"
                      onClick={() => setPreviewImage(p.proofScreenshotUrl)}
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                      <span className="bg-white text-gray-900 text-xs font-bold px-3 py-1.5 rounded-full shadow-md">
                        🔍 Click to Enlarge
                      </span>
                    </div>
                  </div>
                ) : (
                  <div className="h-24 bg-gray-100 rounded-xl flex items-center justify-center text-xs text-gray-400">
                    No image URL attached
                  </div>
                )}
              </div>

              {/* Action Buttons */}
              <div className="flex items-center space-x-3 pt-2">
                <button
                  onClick={() => handleVerify(p.id, "APPROVE")}
                  disabled={actionLoadingId === p.id}
                  className="flex-1 bg-green-600 hover:bg-green-700 text-white text-sm font-bold py-3 rounded-xl shadow-xs transition-colors disabled:opacity-50"
                >
                  {actionLoadingId === p.id ? "Processing..." : "Approve & Confirm Order"}
                </button>

                <button
                  onClick={() => setShowRejectModal(p.id)}
                  disabled={actionLoadingId === p.id}
                  className="px-4 py-3 bg-red-50 hover:bg-red-100 text-[#E52829] text-sm font-bold rounded-xl border border-red-200 transition-colors disabled:opacity-50"
                >
                  Reject
                </button>
              </div>

              {/* Rejection Modal / Inline input */}
              {showRejectModal === p.id && (
                <div className="pt-3 border-t border-red-100 space-y-2">
                  <input
                    type="text"
                    placeholder="Reason for rejection (e.g. invalid amount, fake screenshot)..."
                    value={rejectionReason[p.id] || ""}
                    onChange={(e) =>
                      setRejectionReason({ ...rejectionReason, [p.id]: e.target.value })
                    }
                    className="w-full bg-white border border-gray-300 rounded-lg px-3 py-2 text-xs text-gray-800 focus:outline-none focus:border-[#E52829]"
                  />
                  <div className="flex justify-end space-x-2">
                    <button
                      onClick={() => setShowRejectModal(null)}
                      className="px-3 py-1 text-xs text-gray-500 font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      onClick={() => handleVerify(p.id, "REJECT")}
                      disabled={actionLoadingId === p.id}
                      className="px-3 py-1 bg-[#E52829] text-white text-xs font-bold rounded-md hover:bg-red-700"
                    >
                      Confirm Reject
                    </button>
                  </div>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* Image Preview Modal */}
      {previewImage && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="relative max-w-3xl max-h-[90vh] bg-white rounded-2xl overflow-hidden p-2">
            <button
              onClick={() => setPreviewImage(null)}
              className="absolute top-4 right-4 z-10 w-8 h-8 rounded-full bg-black/60 text-white font-black flex items-center justify-center hover:bg-black"
            >
              ✕
            </button>
            <img src={previewImage} alt="Enlarged Proof" className="max-h-[85vh] object-contain mx-auto" />
          </div>
        </div>
      )}
    </div>
  );
}
