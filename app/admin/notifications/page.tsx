"use client";

import React, { useEffect, useState } from "react";

interface NotificationTemplate {
  id: string;
  key: string;
  title: string;
  body: string;
  isSystem: boolean;
  createdAt: string;
}

export default function AdminNotificationsPage() {
  const [activeTab, setActiveTab] = useState<"CAMPAIGN" | "TEMPLATES">("CAMPAIGN");
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);

  // Campaign Form State
  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [audienceType, setAudienceType] = useState<"ALL_ACTIVE_USERS" | "SEGMENT" | "SPECIFIC_USERS">("ALL_ACTIVE_USERS");
  const [specificUserIds, setSpecificUserIds] = useState("");
  const [filterNewsletter, setFilterNewsletter] = useState(false);
  const [filterHasOrdered, setFilterHasOrdered] = useState(false);
  const [sendMode, setSendMode] = useState<"NOW" | "SCHEDULED">("NOW");
  const [scheduledAt, setScheduledAt] = useState("");

  // Template Form Modal
  const [editingTemplate, setEditingTemplate] = useState<Partial<NotificationTemplate> | null>(null);

  // Status Alerts
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const fetchTemplates = async () => {
    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch("/api/v1/admin/notification-templates");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setTemplates(json.data);
        if (json.data.length > 0) {
          const defaultTpl = json.data.find((t: NotificationTemplate) => !t.isSystem) || json.data[0];
          setSelectedTemplateId(defaultTpl.id);
        }
      }
    } catch (err) {
      setErrorMsg("Failed to load push notification templates.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTemplates();
  }, []);

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSending(true);
      setErrorMsg(null);
      setSuccessMsg(null);

      if (!selectedTemplateId) {
        throw new Error("Please select a push notification template.");
      }

      let audience: any = { type: audienceType };
      if (audienceType === "SPECIFIC_USERS") {
        const ids = specificUserIds
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        if (ids.length === 0) {
          throw new Error("Please enter at least one User ID for specific user targeting.");
        }
        audience.userIds = ids;
      } else if (audienceType === "SEGMENT") {
        audience.filters = {
          isNewsletterSubscriber: filterNewsletter ? true : undefined,
          hasOrdered: filterHasOrdered ? true : undefined,
        };
      }

      const res = await fetch("/api/v1/admin/notifications/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: selectedTemplateId,
          audience,
          scheduledAt: sendMode === "SCHEDULED" ? scheduledAt || undefined : undefined,
        }),
      });

      const json = await res.json();
      if (json.success) {
        setSuccessMsg(json.message || "Push campaign dispatched successfully!");
      } else {
        setErrorMsg(json.message || "Failed to dispatch push campaign.");
      }
    } catch (err: any) {
      setErrorMsg(err.message || "Error sending push campaign.");
    } finally {
      setSending(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate || !editingTemplate.key || !editingTemplate.title || !editingTemplate.body) return;

    try {
      setLoading(true);
      setErrorMsg(null);
      const res = await fetch("/api/v1/admin/notification-templates", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingTemplate),
      });
      const json = await res.json();
      if (json.success) {
        setSuccessMsg("Template saved successfully.");
        setEditingTemplate(null);
        await fetchTemplates();
      } else {
        setErrorMsg(json.message || "Failed to save template.");
      }
    } catch (err: any) {
      setErrorMsg("Error saving notification template.");
    } finally {
      setLoading(false);
    }
  };

  const selectedTemplate = templates.find((t) => t.id === selectedTemplateId);

  return (
    <div className="space-y-6">
      {/* Page Title & Navigation Tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-gray-200 pb-5">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">
            Web Push Alerts & Campaigns
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Dispatch instant or scheduled browser push notifications to customers.
          </p>
        </div>

        <div className="flex items-center space-x-2 bg-gray-100 p-1 rounded-xl">
          <button
            onClick={() => setActiveTab("CAMPAIGN")}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors ${
              activeTab === "CAMPAIGN"
                ? "bg-white text-gray-900 shadow-2xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            🚀 Push Composer
          </button>
          <button
            onClick={() => setActiveTab("TEMPLATES")}
            className={`px-4 py-2 text-xs font-bold rounded-lg transition-colors ${
              activeTab === "TEMPLATES"
                ? "bg-white text-gray-900 shadow-2xs"
                : "text-gray-600 hover:text-gray-900"
            }`}
          >
            📝 Templates ({templates.length})
          </button>
        </div>
      </div>

      {/* Global Alerts */}
      {errorMsg && (
        <div className="p-4 rounded-xl bg-red-50 border border-[#E52829] text-[#E52829] text-sm font-bold flex items-center justify-between">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)}>✕</button>
        </div>
      )}
      {successMsg && (
        <div className="p-4 rounded-xl bg-green-50 border border-green-500 text-green-700 text-sm font-bold flex items-center justify-between">
          <span>{successMsg}</span>
          <button onClick={() => setSuccessMsg(null)}>✕</button>
        </div>
      )}

      {/* Tab 1: Campaign Composer */}
      {activeTab === "CAMPAIGN" && (
        <div className="bg-white border border-gray-200 rounded-2xl p-6 sm:p-8 shadow-xs max-w-3xl space-y-6">
          <h2 className="text-lg font-bold text-gray-900 border-b border-gray-100 pb-3">
            Compose Push Notification Blast
          </h2>

          <form onSubmit={handleSendCampaign} className="space-y-6">
            {/* 1. Template Picker */}
            <div>
              <label className="block text-xs font-bold text-gray-700 mb-2">
                Select Notification Template
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full bg-white border border-gray-300 rounded-xl px-4 py-3 text-sm text-gray-800 focus:outline-none focus:border-[#E52829]"
              >
                {templates.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.isSystem ? "⚙️ [System] " : "📣 [Campaign] "} {t.title} ({t.key})
                  </option>
                ))}
              </select>
            </div>

            {/* Selected Template Preview Card */}
            {selectedTemplate && (
              <div className="bg-gray-50 border border-gray-200 rounded-xl p-4 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="font-bold text-gray-500 uppercase tracking-wider">
                    Notification Preview
                  </span>
                  {selectedTemplate.isSystem ? (
                    <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      System Transactional
                    </span>
                  ) : (
                    <span className="bg-purple-100 text-purple-800 text-[10px] font-bold px-2 py-0.5 rounded-full">
                      Campaign Broadcast
                    </span>
                  )}
                </div>
                <p className="font-bold text-gray-900 text-sm pt-1">
                  {selectedTemplate.title}
                </p>
                <p className="text-gray-600">
                  {selectedTemplate.body}
                </p>
              </div>
            )}

            {/* 2. Audience Selection */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-gray-700">
                Target Audience
              </label>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label
                  className={`p-3 rounded-xl border flex items-center space-x-2 cursor-pointer text-xs font-bold transition-all ${
                    audienceType === "ALL_ACTIVE_USERS"
                      ? "border-[#E52829] bg-red-50/50 text-[#E52829]"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="audience"
                    checked={audienceType === "ALL_ACTIVE_USERS"}
                    onChange={() => setAudienceType("ALL_ACTIVE_USERS")}
                    className="accent-[#E52829]"
                  />
                  <span>All Active Devices</span>
                </label>

                <label
                  className={`p-3 rounded-xl border flex items-center space-x-2 cursor-pointer text-xs font-bold transition-all ${
                    audienceType === "SEGMENT"
                      ? "border-[#E52829] bg-red-50/50 text-[#E52829]"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="audience"
                    checked={audienceType === "SEGMENT"}
                    onChange={() => setAudienceType("SEGMENT")}
                    className="accent-[#E52829]"
                  />
                  <span>Filtered Segment</span>
                </label>

                <label
                  className={`p-3 rounded-xl border flex items-center space-x-2 cursor-pointer text-xs font-bold transition-all ${
                    audienceType === "SPECIFIC_USERS"
                      ? "border-[#E52829] bg-red-50/50 text-[#E52829]"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="audience"
                    checked={audienceType === "SPECIFIC_USERS"}
                    onChange={() => setAudienceType("SPECIFIC_USERS")}
                    className="accent-[#E52829]"
                  />
                  <span>Specific User IDs</span>
                </label>
              </div>

              {/* Segment Filters */}
              {audienceType === "SEGMENT" && (
                <div className="bg-gray-50 p-4 rounded-xl space-y-2 border border-gray-200 text-xs font-medium">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filterNewsletter}
                      onChange={(e) => setFilterNewsletter(e.target.checked)}
                      className="rounded text-[#E52829]"
                    />
                    <span>Subscribed to Newsletter</span>
                  </label>
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={filterHasOrdered}
                      onChange={(e) => setFilterHasOrdered(e.target.checked)}
                      className="rounded text-[#E52829]"
                    />
                    <span>Has placed at least 1 order</span>
                  </label>
                </div>
              )}

              {/* Specific User IDs Input */}
              {audienceType === "SPECIFIC_USERS" && (
                <div>
                  <input
                    type="text"
                    placeholder="Comma-separated User IDs (e.g. user_123, user_456)..."
                    value={specificUserIds}
                    onChange={(e) => setSpecificUserIds(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-xl px-4 py-3 text-xs text-gray-800 focus:outline-none focus:border-[#E52829]"
                  />
                </div>
              )}
            </div>

            {/* 3. Dispatch Mode Selection */}
            <div className="space-y-3">
              <label className="block text-xs font-bold text-gray-700">
                Dispatch Mode
              </label>

              <div className="grid grid-cols-2 gap-3">
                <label
                  className={`p-3 rounded-xl border flex items-center space-x-2 cursor-pointer text-xs font-bold transition-all ${
                    sendMode === "NOW"
                      ? "border-green-600 bg-green-50 text-green-700"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="sendMode"
                    checked={sendMode === "NOW"}
                    onChange={() => {
                      setSendMode("NOW");
                      setScheduledAt("");
                    }}
                    className="accent-green-600"
                  />
                  <span>⚡ Send Immediately (فوراً الآن)</span>
                </label>

                <label
                  className={`p-3 rounded-xl border flex items-center space-x-2 cursor-pointer text-xs font-bold transition-all ${
                    sendMode === "SCHEDULED"
                      ? "border-[#E52829] bg-red-50/50 text-[#E52829]"
                      : "border-gray-200 text-gray-700 hover:bg-gray-50"
                  }`}
                >
                  <input
                    type="radio"
                    name="sendMode"
                    checked={sendMode === "SCHEDULED"}
                    onChange={() => setSendMode("SCHEDULED")}
                    className="accent-[#E52829]"
                  />
                  <span>📅 Schedule for Later (جدولة)</span>
                </label>
              </div>

              {sendMode === "SCHEDULED" && (
                <div>
                  <label className="block text-xs font-bold text-gray-700 mb-1.5">
                    Select Future Date & Time
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduledAt}
                    onChange={(e) => setScheduledAt(e.target.value)}
                    className="w-full bg-white border border-gray-300 rounded-xl px-4 py-3 text-xs text-gray-800 focus:outline-none focus:border-[#E52829]"
                  />
                </div>
              )}
            </div>

            {/* Dispatch Button */}
            <button
              type="submit"
              disabled={sending}
              className="w-full bg-[#E52829] hover:bg-red-700 text-white font-extrabold py-3.5 px-6 rounded-xl shadow-md transition-all text-sm cursor-pointer disabled:opacity-50"
            >
              {sending
                ? "Dispatching Push Campaign..."
                : sendMode === "SCHEDULED"
                ? "📅 Schedule Push Campaign"
                : "⚡ Send Push Notification Now"}
            </button>
          </form>
        </div>
      )}

      {/* Tab 2: Templates Management */}
      {activeTab === "TEMPLATES" && (
        <div className="space-y-6">
          <div className="flex justify-end">
            <button
              onClick={() =>
                setEditingTemplate({
                  key: "",
                  title: "",
                  body: "",
                  isSystem: false,
                })
              }
              className="bg-[#E52829] hover:bg-red-700 text-white font-extrabold text-xs px-4 py-2.5 rounded-xl shadow-xs transition-colors"
            >
              + Create Template
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {templates.map((tpl) => (
              <div
                key={tpl.id}
                className="bg-white border border-gray-200 rounded-2xl p-6 shadow-xs flex flex-col justify-between space-y-4"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-mono text-xs font-extrabold text-gray-900 bg-gray-100 px-2 py-1 rounded">
                      {tpl.key}
                    </span>
                    {tpl.isSystem ? (
                      <span className="bg-blue-100 text-blue-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                        System Transactional
                      </span>
                    ) : (
                      <span className="bg-purple-100 text-purple-800 text-[10px] font-extrabold px-2 py-0.5 rounded-full uppercase">
                        Campaign
                      </span>
                    )}
                  </div>
                  <h3 className="font-bold text-gray-900 text-base">{tpl.title}</h3>
                  <p className="text-xs text-gray-600 mt-1">{tpl.body}</p>
                </div>

                <div className="flex justify-end pt-2 border-t border-gray-100">
                  <button
                    onClick={() => setEditingTemplate(tpl)}
                    className="text-xs font-bold text-[#E52829] hover:underline"
                  >
                    Edit Template
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Template Edit Modal */}
      {editingTemplate && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl p-6 sm:p-8 max-w-lg w-full space-y-5 shadow-xl">
            <h3 className="text-lg font-bold text-gray-900 border-b pb-3">
              {editingTemplate.id ? "Edit Template" : "New Push Template"}
            </h3>

            <form onSubmit={handleSaveTemplate} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Unique Key</label>
                <input
                  type="text"
                  placeholder="e.g. SUMMER_PROMO"
                  value={editingTemplate.key || ""}
                  disabled={!!editingTemplate.id}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, key: e.target.value.toUpperCase() })
                  }
                  className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-xs font-mono text-gray-800 focus:outline-none focus:border-[#E52829]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Title (Headline)</label>
                <input
                  type="text"
                  placeholder="Notification title..."
                  value={editingTemplate.title || ""}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, title: e.target.value })
                  }
                  className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-xs text-gray-800 focus:outline-none focus:border-[#E52829]"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-gray-700 mb-1">Body Text</label>
                <textarea
                  rows={3}
                  placeholder="Notification body... supports {{variable}} placeholders"
                  value={editingTemplate.body || ""}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, body: e.target.value })
                  }
                  className="w-full bg-white border border-gray-300 rounded-xl px-4 py-2.5 text-xs text-gray-800 focus:outline-none focus:border-[#E52829]"
                />
              </div>

              <div className="flex items-center space-x-2 pt-1">
                <input
                  type="checkbox"
                  id="isSystem"
                  checked={editingTemplate.isSystem || false}
                  onChange={(e) =>
                    setEditingTemplate({ ...editingTemplate, isSystem: e.target.checked })
                  }
                  className="rounded text-[#E52829]"
                />
                <label htmlFor="isSystem" className="text-xs font-bold text-gray-700">
                  System Transactional Template
                </label>
              </div>

              <div className="flex justify-end space-x-3 pt-3">
                <button
                  type="button"
                  onClick={() => setEditingTemplate(null)}
                  className="px-4 py-2 text-xs font-bold text-gray-600 hover:text-gray-900"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2.5 bg-[#E52829] text-white text-xs font-extrabold rounded-xl hover:bg-red-700 shadow-xs"
                >
                  Save Template
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
