"use client";

import React, { useEffect, useState, useCallback } from "react";

interface EmailTemplate {
  id: string;
  key: string;
  name: string;
  subject: string;
  htmlBody: string;
  isSystem: boolean;
  sentCount?: number;
  createdAt: string;
}

interface SentEmail {
  id: string;
  recipientEmail: string;
  status: "QUEUED" | "SENT" | "FAILED" | "BOUNCED";
  providerMessageId: string | null;
  error: string | null;
  sentAt: string | null;
  createdAt: string;
  template: { key: string; name: string; isSystem: boolean };
  recipientUser?: { fullName: string; email: string } | null;
}

export default function AdminEmailsPage() {
  const [activeTab, setActiveTab] = useState<"templates" | "composer" | "history">("composer");
  const [templates, setTemplates] = useState<EmailTemplate[]>([]);
  const [sentLogs, setSentLogs] = useState<SentEmail[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Template Modal State
  const [isTemplateModalOpen, setIsTemplateModalOpen] = useState(false);
  const [editingTemplate, setEditingTemplate] = useState<EmailTemplate | null>(null);
  const [templateForm, setTemplateForm] = useState({
    key: "",
    name: "",
    subject: "",
    htmlBody: "",
  });
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [templateError, setTemplateError] = useState<string | null>(null);

  // Campaign Composer State
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [audienceType, setAudienceType] = useState<"ALL_ACTIVE_USERS" | "NEWSLETTER_SUBSCRIBERS" | "CUSTOMERS_WITH_ORDERS" | "SPECIFIC_USERS">("NEWSLETTER_SUBSCRIBERS");
  const [specificUserIds, setSpecificUserIds] = useState("");
  const [dispatching, setDispatching] = useState(false);
  const [dispatchResult, setDispatchResult] = useState<{ success: boolean; message: string } | null>(null);

  // Fetch Templates
  const fetchTemplates = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/email-templates");
      const json = await res.json();
      if (json.success) {
        setTemplates(json.data);
        if (json.data.length > 0 && !selectedTemplateId) {
          const firstNonSystem = json.data.find((t: EmailTemplate) => !t.isSystem) || json.data[0];
          setSelectedTemplateId(firstNonSystem.id);
        }
      }
    } catch (err: any) {
      console.error("Failed to load templates:", err);
    }
  }, [selectedTemplateId]);

  // Fetch Sent Logs
  const fetchSentLogs = useCallback(async () => {
    try {
      const res = await fetch("/api/v1/admin/emails/sent?limit=50");
      const json = await res.json();
      if (json.success) {
        setSentLogs(json.data);
      }
    } catch (err: any) {
      console.error("Failed to load email logs:", err);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    Promise.all([fetchTemplates(), fetchSentLogs()]).finally(() => setLoading(false));
  }, [fetchTemplates, fetchSentLogs]);

  // Open Template Modal
  const handleOpenCreateTemplate = () => {
    setEditingTemplate(null);
    setTemplateForm({
      key: "",
      name: "",
      subject: "",
      htmlBody: `<div style="font-family: Arial, sans-serif; padding: 20px;">
  <h2>Hello {{fullName}},</h2>
  <p>Your promotional message here...</p>
</div>`,
    });
    setTemplateError(null);
    setIsTemplateModalOpen(true);
  };

  const handleOpenEditTemplate = (t: EmailTemplate) => {
    setEditingTemplate(t);
    setTemplateForm({
      key: t.key,
      name: t.name,
      subject: t.subject,
      htmlBody: t.htmlBody,
    });
    setTemplateError(null);
    setIsTemplateModalOpen(true);
  };

  // Submit Template Form
  const handleSubmitTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTemplate(true);
    setTemplateError(null);

    try {
      const url = editingTemplate
        ? `/api/v1/admin/email-templates/${editingTemplate.id}`
        : "/api/v1/admin/email-templates";
      const method = editingTemplate ? "PATCH" : "POST";

      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(templateForm),
      });

      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.message || "Failed to save template.");
      }

      setIsTemplateModalOpen(false);
      fetchTemplates();
    } catch (err: any) {
      setTemplateError(err.message || "Error saving template.");
    } finally {
      setSavingTemplate(false);
    }
  };

  // Dispatch Campaign Send
  const handleDispatchCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    setDispatching(true);
    setDispatchResult(null);

    const selectedTemp = templates.find((t) => t.id === selectedTemplateId);
    if (!selectedTemp) {
      setDispatchResult({ success: false, message: "Please select a valid email template." });
      setDispatching(false);
      return;
    }

    if (selectedTemp.isSystem) {
      setDispatchResult({
        success: false,
        message: "System transactional templates (e.g. signup verification) cannot be manually dispatched.",
      });
      setDispatching(false);
      return;
    }

    let audiencePayload: any = {};
    if (audienceType === "ALL_ACTIVE_USERS") {
      audiencePayload = { type: "ALL_ACTIVE_USERS" };
    } else if (audienceType === "NEWSLETTER_SUBSCRIBERS") {
      audiencePayload = { type: "SEGMENT", filters: { isNewsletterSubscriber: true } };
    } else if (audienceType === "CUSTOMERS_WITH_ORDERS") {
      audiencePayload = { type: "SEGMENT", filters: { hasOrdered: true } };
    } else if (audienceType === "SPECIFIC_USERS") {
      const ids = specificUserIds.split(",").map((s) => s.trim()).filter(Boolean);
      audiencePayload = { type: "SPECIFIC_USERS", userIds: ids };
    }

    try {
      const res = await fetch("/api/v1/admin/emails/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: selectedTemplateId,
          audience: audiencePayload,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setDispatchResult({
          success: true,
          message: json.message || `Dispatched to ${json.totalRecipients} recipients (${json.sentCount} sent, ${json.failedCount} failed).`,
        });
        fetchSentLogs();
      } else {
        setDispatchResult({
          success: false,
          message: json.message || "Failed to dispatch campaign.",
        });
      }
    } catch (err: any) {
      setDispatchResult({
        success: false,
        message: err.message || "Error connecting to server.",
      });
    } finally {
      setDispatching(false);
    }
  };

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  return (
    <div className="space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between border-b border-gray-200 pb-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 tracking-tight">Email System & Campaigns</h1>
          <p className="text-sm text-gray-500 mt-0.5">
            Manage transactional email templates, compose marketing blasts, and trace Resend delivery status
          </p>
        </div>
        <button
          onClick={handleOpenCreateTemplate}
          className="mt-4 sm:mt-0 inline-flex items-center justify-center px-4 py-2 border border-transparent rounded-lg shadow-sm text-sm font-medium text-white bg-[#E52829] hover:bg-red-700 transition-colors cursor-pointer"
        >
          + Create Custom Template
        </button>
      </div>

      {/* Navigation Tabs */}
      <div className="flex border-b border-gray-200 space-x-8">
        <button
          onClick={() => setActiveTab("composer")}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "composer"
              ? "border-[#E52829] text-[#E52829]"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          🚀 Dispatch Campaign
        </button>
        <button
          onClick={() => setActiveTab("templates")}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "templates"
              ? "border-[#E52829] text-[#E52829]"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          📄 Templates ({templates.length})
        </button>
        <button
          onClick={() => setActiveTab("history")}
          className={`pb-3 text-sm font-semibold border-b-2 transition-colors cursor-pointer ${
            activeTab === "history"
              ? "border-[#E52829] text-[#E52829]"
              : "border-transparent text-gray-500 hover:text-gray-900"
          }`}
        >
          📜 Sent History Logs ({sentLogs.length})
        </button>
      </div>

      {/* TAB 1: CAMPAIGN DISPATCH COMPOSER */}
      {activeTab === "composer" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-7 bg-white p-6 rounded-xl border border-gray-200 shadow-xs space-y-5">
            <h3 className="text-lg font-bold text-gray-900 border-b border-gray-100 pb-3">
              Compose & Dispatch Email Blast
            </h3>

            {dispatchResult && (
              <div
                className={`p-4 rounded-xl text-sm font-semibold border ${
                  dispatchResult.success
                    ? "bg-emerald-50 border-emerald-200 text-emerald-800"
                    : "bg-red-50 border-red-200 text-red-700"
                }`}
              >
                {dispatchResult.message}
              </div>
            )}

            <form onSubmit={handleDispatchCampaign} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  1. Select Email Template *
                </label>
                <select
                  required
                  value={selectedTemplateId}
                  onChange={(e) => setSelectedTemplateId(e.target.value)}
                  className="w-full px-3.5 py-2.5 border border-gray-300 rounded-lg text-sm text-gray-900 bg-white focus:ring-[#E52829]"
                >
                  <option value="">-- Choose Template --</option>
                  {templates.map((t) => (
                    <option key={t.id} value={t.id} disabled={t.isSystem}>
                      {t.name} ({t.key}) {t.isSystem ? "[SYSTEM TRANSACTIONAL - DISABLED FOR BLASTS]" : ""}
                    </option>
                  ))}
                </select>
                {selectedTemplate?.isSystem && (
                  <p className="text-xs text-red-600 mt-1 font-medium">
                    ⚠️ System transactional templates cannot be manually blasted to audiences.
                  </p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                  2. Select Target Audience Segment *
                </label>
                <div className="space-y-2">
                  <label className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="audience"
                      checked={audienceType === "NEWSLETTER_SUBSCRIBERS"}
                      onChange={() => setAudienceType("NEWSLETTER_SUBSCRIBERS")}
                      className="text-[#E52829] focus:ring-[#E52829]"
                    />
                    <div>
                      <span className="text-sm font-bold text-gray-900 block">Newsletter Subscribers</span>
                      <span className="text-xs text-gray-500">
                        Sends to all users opted into newsletter & standalone subscribers
                      </span>
                    </div>
                  </label>

                  <label className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="audience"
                      checked={audienceType === "ALL_ACTIVE_USERS"}
                      onChange={() => setAudienceType("ALL_ACTIVE_USERS")}
                      className="text-[#E52829] focus:ring-[#E52829]"
                    />
                    <div>
                      <span className="text-sm font-bold text-gray-900 block">All Active Registered Users</span>
                      <span className="text-xs text-gray-500">Sends to all registered accounts in the system</span>
                    </div>
                  </label>

                  <label className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="audience"
                      checked={audienceType === "CUSTOMERS_WITH_ORDERS"}
                      onChange={() => setAudienceType("CUSTOMERS_WITH_ORDERS")}
                      className="text-[#E52829] focus:ring-[#E52829]"
                    />
                    <div>
                      <span className="text-sm font-bold text-gray-900 block">Customers With Previous Orders</span>
                      <span className="text-xs text-gray-500">Targets customers who have placed at least 1 order</span>
                    </div>
                  </label>

                  <label className="flex items-center space-x-3 p-3 border border-gray-200 rounded-lg cursor-pointer hover:bg-gray-50">
                    <input
                      type="radio"
                      name="audience"
                      checked={audienceType === "SPECIFIC_USERS"}
                      onChange={() => setAudienceType("SPECIFIC_USERS")}
                      className="text-[#E52829] focus:ring-[#E52829]"
                    />
                    <div>
                      <span className="text-sm font-bold text-gray-900 block">Specific User IDs</span>
                      <span className="text-xs text-gray-500">Target individual users by comma-separated IDs</span>
                    </div>
                  </label>
                </div>
              </div>

              {audienceType === "SPECIFIC_USERS" && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase mb-1">
                    Enter User IDs (Comma-separated)
                  </label>
                  <input
                    type="text"
                    value={specificUserIds}
                    onChange={(e) => setSpecificUserIds(e.target.value)}
                    placeholder="clx123456, clx789012"
                    className="w-full px-3.5 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                  />
                </div>
              )}

              <div className="pt-4 border-t border-gray-100 flex justify-end">
                <button
                  type="submit"
                  disabled={dispatching || !selectedTemplateId || selectedTemplate?.isSystem}
                  className="px-6 py-3 bg-[#E52829] text-white font-bold text-sm rounded-lg hover:bg-red-700 transition-colors shadow-xs disabled:opacity-50 cursor-pointer"
                >
                  {dispatching ? "Dispatching via Resend..." : "🚀 Dispatch Campaign Now"}
                </button>
              </div>
            </form>
          </div>

          {/* Template Live Preview Box */}
          <div className="lg:col-span-5 bg-white p-6 rounded-xl border border-gray-200 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-gray-900 border-b border-gray-100 pb-2">
              Template Preview
            </h3>
            {selectedTemplate ? (
              <div className="space-y-3">
                <div className="bg-gray-50 p-3 rounded-lg border border-gray-200">
                  <span className="text-xs text-gray-400 font-bold uppercase block">Subject Line</span>
                  <span className="text-sm font-bold text-gray-900">{selectedTemplate.subject}</span>
                </div>

                <div className="bg-gray-50 p-3 rounded-lg border border-gray-200 overflow-hidden">
                  <span className="text-xs text-gray-400 font-bold uppercase block mb-2">HTML Body Render</span>
                  <div
                    className="bg-white p-4 rounded border border-gray-200 max-h-80 overflow-y-auto text-xs"
                    dangerouslySetInnerHTML={{
                      __html: selectedTemplate.htmlBody
                        .replace(/{{fullName}}/g, "Ahmed Hassan")
                        .replace(/{{customerName}}/g, "Ahmed Hassan")
                        .replace(/{{code}}/g, "849201")
                        .replace(/{{orderNumber}}/g, "SF-849201")
                        .replace(/{{totalAmount}}/g, "450.00"),
                    }}
                  />
                </div>
              </div>
            ) : (
              <div className="text-center py-12 text-gray-400 text-sm">
                Select a template to view live HTML rendering
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: TEMPLATES MANAGEMENT */}
      {activeTab === "templates" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          <table className="w-full text-left text-sm text-gray-600">
            <thead className="bg-gray-50 text-gray-700 text-xs font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3.5">Template Name & Key</th>
                <th className="px-6 py-3.5">Subject</th>
                <th className="px-6 py-3.5">Type</th>
                <th className="px-6 py-3.5">Total Sent</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {templates.map((t) => (
                <tr key={t.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <div className="font-bold text-gray-900 text-base">{t.name}</div>
                    <div className="text-xs font-mono text-gray-500">{t.key}</div>
                  </td>
                  <td className="px-6 py-4 font-medium text-gray-800">{t.subject}</td>
                  <td className="px-6 py-4">
                    {t.isSystem ? (
                      <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-md text-xs font-bold">
                        🔒 System Transactional
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 bg-blue-100 text-blue-800 rounded-md text-xs font-bold">
                        📢 Marketing Campaign
                      </span>
                    )}
                  </td>
                  <td className="px-6 py-4 font-bold text-gray-900">{t.sentCount || 0} emails</td>
                  <td className="px-6 py-4 text-right">
                    <button
                      onClick={() => handleOpenEditTemplate(t)}
                      className="px-3 py-1.5 border border-gray-300 rounded-md text-xs font-semibold text-gray-700 hover:bg-gray-50 cursor-pointer"
                    >
                      Edit Wording →
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 3: SENT EMAIL HISTORY LOGS */}
      {activeTab === "history" && (
        <div className="bg-white rounded-xl border border-gray-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-gray-200 flex justify-between items-center bg-gray-50">
            <h3 className="text-sm font-bold text-gray-900">Sent Logs & Resend Message Tracing</h3>
            <button
              onClick={fetchSentLogs}
              className="text-xs font-semibold text-[#E52829] hover:underline"
            >
              🔄 Refresh Logs
            </button>
          </div>

          <table className="w-full text-left text-sm text-gray-600">
            <thead className="bg-gray-50 text-gray-700 text-xs font-semibold uppercase tracking-wider">
              <tr>
                <th className="px-6 py-3.5">Recipient</th>
                <th className="px-6 py-3.5">Template</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5">Resend Message ID</th>
                <th className="px-6 py-3.5">Sent At</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200">
              {sentLogs.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-gray-400">
                    No sent email logs found.
                  </td>
                </tr>
              ) : (
                sentLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <div className="font-bold text-gray-900">{log.recipientEmail}</div>
                      {log.recipientUser && (
                        <div className="text-xs text-gray-500">{log.recipientUser.fullName}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className="font-semibold text-gray-800">{log.template.name}</span>
                      <div className="text-xs font-mono text-gray-500">{log.template.key}</div>
                    </td>
                    <td className="px-6 py-4">
                      {log.status === "SENT" && (
                        <span className="px-2.5 py-1 bg-emerald-100 text-emerald-800 rounded-md text-xs font-bold">
                          ✓ SENT
                        </span>
                      )}
                      {log.status === "FAILED" && (
                        <span
                          className="px-2.5 py-1 bg-red-100 text-red-800 rounded-md text-xs font-bold"
                          title={log.error || ""}
                        >
                          ✕ FAILED
                        </span>
                      )}
                      {log.status === "QUEUED" && (
                        <span className="px-2.5 py-1 bg-amber-100 text-amber-800 rounded-md text-xs font-bold">
                          ⏳ QUEUED
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4 font-mono text-xs text-gray-600">
                      {log.providerMessageId || "-"}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-500">
                      {new Date(log.createdAt).toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* Modal for Creating/Editing Template */}
      {isTemplateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 overflow-y-auto">
          <div className="bg-white rounded-xl max-w-2xl w-full p-6 space-y-4 my-8 shadow-xl">
            <div className="flex justify-between items-center border-b border-gray-100 pb-3">
              <h3 className="text-lg font-bold text-gray-900">
                {editingTemplate ? `Edit Template: ${editingTemplate.name}` : "Create Custom Email Template"}
              </h3>
              <button
                onClick={() => setIsTemplateModalOpen(false)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold cursor-pointer"
              >
                ✕
              </button>
            </div>

            {templateError && (
              <div className="bg-red-50 text-red-700 p-3 rounded-lg text-sm border border-red-200">
                {templateError}
              </div>
            )}

            <form onSubmit={handleSubmitTemplate} className="space-y-4">
              {!editingTemplate && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 uppercase">
                    Template Unique Key *
                  </label>
                  <input
                    type="text"
                    required
                    value={templateForm.key}
                    onChange={(e) => setTemplateForm({ ...templateForm, key: e.target.value })}
                    placeholder="e.g. RAMADAN_OFFER_2026"
                    className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Template Display Name *</label>
                <input
                  type="text"
                  required
                  value={templateForm.name}
                  onChange={(e) => setTemplateForm({ ...templateForm, name: e.target.value })}
                  placeholder="e.g. Ramadan Special Discount"
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">Email Subject *</label>
                <input
                  type="text"
                  required
                  value={templateForm.subject}
                  onChange={(e) => setTemplateForm({ ...templateForm, subject: e.target.value })}
                  placeholder="e.g. Special Offer: 20% off Sufra Family Kits!"
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm text-gray-900 focus:ring-[#E52829]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 uppercase">
                  HTML Body (supports {"{{fullName}}"}, {"{{customerName}}"}, etc.) *
                </label>
                <textarea
                  rows={8}
                  required
                  value={templateForm.htmlBody}
                  onChange={(e) => setTemplateForm({ ...templateForm, htmlBody: e.target.value })}
                  className="mt-1 w-full px-3 py-2 border border-gray-300 rounded-lg text-sm font-mono text-gray-900 focus:ring-[#E52829]"
                ></textarea>
              </div>

              <div className="flex justify-end space-x-3 pt-4 border-t border-gray-100">
                <button
                  type="button"
                  onClick={() => setIsTemplateModalOpen(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm font-medium text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingTemplate}
                  className="px-4 py-2 bg-[#E52829] text-white rounded-lg text-sm font-semibold hover:bg-red-700 disabled:opacity-50"
                >
                  {savingTemplate ? "Saving..." : "Save Template"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
