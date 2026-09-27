"use client";

import React, { useEffect, useState, useCallback } from "react";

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

export default function AdminPartnershipsPage() {
  const [requests, setRequests] = useState<PartnershipRequest[]>([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, totalPages: 1, totalCount: 0 });
  const [statusFilter, setStatusFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedRequest, setSelectedRequest] = useState<PartnershipRequest | null>(null);
  const [updatingId, setUpdatingId] = useState<string | null>(null);

  const fetchRequests = useCallback(async (page: number = 1) => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams({
        page: page.toString(),
        limit: "10",
      });
      if (statusFilter) params.set("status", statusFilter);

      const res = await fetch(`/api/v1/admin/partnership-requests?${params.toString()}`);
      const json = await res.json();

      if (json.success) {
        setRequests(json.data);
        setPagination(json.pagination);
      } else {
        setError(json.message || "Failed to fetch partnership requests.");
      }
    } catch (err: any) {
      setError(err.message || "Error loading requests.");
    } finally {
      setLoading(false);
    }
  }, [statusFilter]);

  useEffect(() => {
    fetchRequests(1);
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
        setRequests((prev) =>
          prev.map((r) => (r.id === id ? { ...r, status: newStatus } : r))
        );
        if (selectedRequest && selectedRequest.id === id) {
          setSelectedRequest((prev) => (prev ? { ...prev, status: newStatus } : null));
        }
      } else {
        alert(json.message || "Failed to update status.");
      }
    } catch (err) {
      alert("Error updating status.");
    } finally {
      setUpdatingId(null);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Partnership Requests</h1>
        <p className="text-sm text-gray-500 mt-0.5">Review and manage inbound B2B partnership applications</p>
      </div>

      {/* Filter Bar */}
      <div className="bg-white p-4 rounded-xl border border-gray-200 flex flex-col sm:flex-row gap-4 items-center justify-between">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-[#E52829] bg-white w-full sm:w-64"
        >
          <option value="">All Statuses</option>
          {PARTNERSHIP_STATUSES.map((st) => (
            <option key={st} value={st}>
              {st}
            </option>
          ))}
        </select>
        <div className="text-xs text-gray-500 font-medium">Total Requests: {pagination.totalCount}</div>
      </div>

      {/* Requests Table */}
      <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-gray-500">Loading partnership requests...</div>
        ) : error ? (
          <div className="p-8 text-center text-red-600">{error}</div>
        ) : requests.length === 0 ? (
          <div className="p-12 text-center text-gray-500">No partnership requests found.</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-gray-600">
              <thead className="bg-gray-50 text-gray-700 text-xs font-semibold uppercase tracking-wider">
                <tr>
                  <th className="px-6 py-3.5">Organization</th>
                  <th className="px-6 py-3.5">Contact Person</th>
                  <th className="px-6 py-3.5">Type</th>
                  <th className="px-6 py-3.5">Submitted</th>
                  <th className="px-6 py-3.5">Status</th>
                  <th className="px-6 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200">
                {requests.map((r) => (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-gray-900">{r.organizationName}</div>
                      {r.organizationWebsite && (
                        <a
                          href={r.organizationWebsite}
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs text-[#E52829] hover:underline"
                        >
                          {r.organizationWebsite}
                        </a>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-gray-900">{r.contactName}</div>
                      <div className="text-xs text-gray-500">{r.email} • {r.phone}</div>
                    </td>
                    <td className="px-6 py-4 text-xs font-medium text-gray-700">
                      {r.partnershipType?.name || r.partnershipTypeKey}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-500">
                      {new Date(r.createdAt).toLocaleDateString()}
                    </td>
                    <td className="px-6 py-4">
                      <select
                        disabled={updatingId === r.id}
                        value={r.status}
                        onChange={(e) => handleStatusChange(r.id, e.target.value)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer focus:outline-none ${
                          r.status === "QUALIFIED" || r.status === "CONVERTED"
                            ? "bg-emerald-50 text-emerald-800 border-emerald-300"
                            : r.status === "NEW"
                            ? "bg-blue-50 text-blue-800 border-blue-300"
                            : r.status === "REJECTED"
                            ? "bg-red-50 text-red-800 border-red-300"
                            : "bg-gray-100 text-gray-700 border-gray-300"
                        }`}
                      >
                        {PARTNERSHIP_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => setSelectedRequest(r)}
                        className="text-xs font-semibold text-[#E52829] hover:underline"
                      >
                        View Details →
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {/* Pagination */}
        {pagination.totalPages > 1 && (
          <div className="px-6 py-4 bg-gray-50 border-t border-gray-200 flex items-center justify-between">
            <span className="text-xs text-gray-500">
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex space-x-2">
              <button
                disabled={pagination.page <= 1}
                onClick={() => fetchRequests(pagination.page - 1)}
                className="px-3 py-1.5 border border-gray-300 rounded text-xs font-medium text-gray-700 disabled:opacity-40 hover:bg-white"
              >
                Previous
              </button>
              <button
                disabled={pagination.page >= pagination.totalPages}
                onClick={() => fetchRequests(pagination.page + 1)}
                className="px-3 py-1.5 border border-gray-300 rounded text-xs font-medium text-gray-700 disabled:opacity-40 hover:bg-white"
              >
                Next
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Details Modal */}
      {selectedRequest && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 space-y-5 my-8 shadow-xl">
            <div className="flex justify-between items-start border-b border-gray-100 pb-3">
              <div>
                <h3 className="text-xl font-bold text-gray-900">{selectedRequest.organizationName}</h3>
                <p className="text-xs text-gray-500">
                  {selectedRequest.partnershipType?.name || selectedRequest.partnershipTypeKey}
                </p>
              </div>
              <button
                onClick={() => setSelectedRequest(null)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3 text-xs text-gray-700 bg-gray-50 p-4 rounded-xl border border-gray-200">
              <div>
                <span className="font-bold text-gray-900">Contact Person:</span> {selectedRequest.contactName} ({selectedRequest.jobTitle || "N/A"})
              </div>
              <div>
                <span className="font-bold text-gray-900">Email:</span> {selectedRequest.email}
              </div>
              <div>
                <span className="font-bold text-gray-900">Phone:</span> {selectedRequest.phone}
              </div>
              {selectedRequest.city && (
                <div>
                  <span className="font-bold text-gray-900">City:</span> {selectedRequest.city}
                </div>
              )}
              {selectedRequest.industry && (
                <div>
                  <span className="font-bold text-gray-900">Industry:</span> {selectedRequest.industry}
                </div>
              )}
              {selectedRequest.organizationWebsite && (
                <div>
                  <span className="font-bold text-gray-900">Website:</span>{" "}
                  <a href={selectedRequest.organizationWebsite} target="_blank" rel="noreferrer" className="text-[#E52829] underline">
                    {selectedRequest.organizationWebsite}
                  </a>
                </div>
              )}
            </div>

            {selectedRequest.message && (
              <div>
                <h4 className="text-xs font-bold text-gray-700 uppercase tracking-wider mb-1">Applicant Message</h4>
                <p className="text-xs text-gray-700 bg-white p-3 border border-gray-200 rounded-lg leading-relaxed">
                  {selectedRequest.message}
                </p>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-gray-700 uppercase mb-1">Update Request Status</label>
              <select
                value={selectedRequest.status}
                onChange={(e) => handleStatusChange(selectedRequest.id, e.target.value)}
                className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm font-semibold"
              >
                {PARTNERSHIP_STATUSES.map((st) => (
                  <option key={st} value={st}>
                    {st}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
