"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  CardsSkeleton,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
} from "../_components/AdminPrimitives";
import { canManageMarketing } from "@/lib/admin/roles";
import { Bell, Send, FileText, Plus, X } from "lucide-react";

interface NotificationTemplate {
  id: string;
  key: string;
  title: string;
  body: string;
  isSystem: boolean;
  createdAt: string;
}

export default function AdminNotificationsPage() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageMarketing(user.role);

  const [activeTab, setActiveTab] = useState<"CAMPAIGN" | "TEMPLATES">("CAMPAIGN");
  const [templates, setTemplates] = useState<NotificationTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const [selectedTemplateId, setSelectedTemplateId] = useState("");
  const [audienceType, setAudienceType] = useState<"ALL_ACTIVE_USERS" | "SEGMENT" | "SPECIFIC_USERS">("ALL_ACTIVE_USERS");
  const [specificUserIds, setSpecificUserIds] = useState("");
  const [filterNewsletter, setFilterNewsletter] = useState(false);
  const [filterHasOrdered, setFilterHasOrdered] = useState(false);
  const [sendMode, setSendMode] = useState<"NOW" | "SCHEDULED">("NOW");
  const [scheduledAt, setScheduledAt] = useState("");

  const [editingTemplate, setEditingTemplate] = useState<Partial<NotificationTemplate> | null>(null);

  const fetchTemplates = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/notification-templates");
      const json = await res.json();
      if (json.success && Array.isArray(json.data)) {
        setTemplates(json.data);
        if (json.data.length > 0 && !selectedTemplateId) {
          const def = json.data.find((tpl: NotificationTemplate) => !tpl.isSystem) || json.data[0];
          setSelectedTemplateId(def.id);
        }
      } else {
        setError(json.message || t.common.loadError);
      }
    } catch {
      setError(t.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [selectedTemplateId, t.common.loadError]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void fetchTemplates();
    });
    return () => {
      active = false;
    };
  }, [fetchTemplates]);

  const handleSendCampaign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedTemplateId) return;
    setSending(true);
    try {
      const audience: Record<string, unknown> = { type: audienceType };
      if (audienceType === "SPECIFIC_USERS") {
        audience.userIds = specificUserIds.split(",").map((s) => s.trim()).filter(Boolean);
      } else if (audienceType === "SEGMENT") {
        audience.filters = {
          isNewsletterSubscriber: filterNewsletter || undefined,
          hasOrdered: filterHasOrdered || undefined,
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
        pushToast({ variant: "success", title: json.message || "Push dispatched" });
      } else {
        pushToast({ variant: "error", title: json.message || "Dispatch failed" });
      }
    } finally {
      setSending(false);
    }
  };

  const handleSaveTemplate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTemplate?.key || !editingTemplate?.title || !editingTemplate?.body) return;
    const res = await fetch("/api/v1/admin/notification-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: editingTemplate.key,
        title: editingTemplate.title,
        body: editingTemplate.body,
      }),
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم حفظ القالب" : "Template saved" });
      setEditingTemplate(null);
      await fetchTemplates();
    } else {
      pushToast({ variant: "error", title: json.message || "Error" });
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.pushAlerts}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "إدارة وإرسال إشعارات المتصفح الفورية والمجدولة."
              : "Send targeted web-push campaigns or manage notification templates."}
          </p>
        </div>

        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => setActiveTab("CAMPAIGN")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-bold min-h-[42px] ${
              activeTab === "CAMPAIGN"
                ? "bg-[#ED1C24] text-white"
                : "bg-white border border-[#E8E8E8]"
            }`}
          >
            <Send size={14} strokeWidth={1.75} />
            <span>{isRtl ? "إرسال حملة" : "Push Composer"}</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab("TEMPLATES")}
            className={`inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-bold min-h-[42px] ${
              activeTab === "TEMPLATES"
                ? "bg-[#ED1C24] text-white"
                : "bg-white border border-[#E8E8E8]"
            }`}
          >
            <FileText size={14} strokeWidth={1.75} />
            <span>{isRtl ? `القوالب (${templates.length})` : `Templates (${templates.length})`}</span>
          </button>
        </div>
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "إجمالي القوالب" : "Total Templates", value: templates.length },
          {
            label: isRtl ? "قوالب الحملات" : "Campaign Templates",
            value: templates.filter((tpl) => !tpl.isSystem).length,
          },
        ]}
      />

      {loading ? (
        <CardsSkeleton count={2} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t.common.retry} onRetry={fetchTemplates} />
      ) : activeTab === "CAMPAIGN" ? (
        <AdminCard className="max-w-2xl">
          <form onSubmit={handleSendCampaign} className="space-y-4">
            <div>
              <label className="block text-xs font-semibold mb-1">
                {isRtl ? "اختر قالب الإشعار *" : "Notification Template *"}
              </label>
              <select
                value={selectedTemplateId}
                onChange={(e) => setSelectedTemplateId(e.target.value)}
                className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
              >
                {templates.map((tpl) => (
                  <option key={tpl.id} value={tpl.id}>
                    {tpl.isSystem ? "[System] " : "[Campaign] "}
                    {tpl.title} ({tpl.key})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                {isRtl ? "الجمهور" : "Audience"}
              </label>
              <select
                value={audienceType}
                onChange={(e) =>
                  setAudienceType(
                    e.target.value as "ALL_ACTIVE_USERS" | "SEGMENT" | "SPECIFIC_USERS"
                  )
                }
                className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
              >
                <option value="ALL_ACTIVE_USERS">{isRtl ? "كل المستخدمين النشطين" : "All Active Users"}</option>
                <option value="SEGMENT">{isRtl ? "شريحة محددة" : "Segment Filters"}</option>
                <option value="SPECIFIC_USERS">{isRtl ? "معرفات مستخدمين محددة" : "Specific User IDs"}</option>
              </select>
            </div>

            {audienceType === "SEGMENT" && (
              <div className="flex flex-wrap gap-4 text-xs font-semibold">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={filterNewsletter}
                    onChange={(e) => setFilterNewsletter(e.target.checked)}
                  />
                  <span>Newsletter / Consented</span>
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={filterHasOrdered}
                    onChange={(e) => setFilterHasOrdered(e.target.checked)}
                  />
                  <span>Has Placed Orders</span>
                </label>
              </div>
            )}

            {audienceType === "SPECIFIC_USERS" && (
              <input
                type="text"
                value={specificUserIds}
                onChange={(e) => setSpecificUserIds(e.target.value)}
                placeholder="user_id_1, user_id_2"
                className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-sm"
              />
            )}

            <div className="flex flex-wrap gap-4 text-xs font-semibold">
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  checked={sendMode === "NOW"}
                  onChange={() => setSendMode("NOW")}
                />
                <span>{isRtl ? "إرسال فوري" : "Send Immediately"}</span>
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="radio"
                  checked={sendMode === "SCHEDULED"}
                  onChange={() => setSendMode("SCHEDULED")}
                />
                <span>{isRtl ? "جدولة لوقت لاحق" : "Schedule for Later"}</span>
              </label>
            </div>

            {sendMode === "SCHEDULED" && (
              <input
                type="datetime-local"
                value={scheduledAt}
                onChange={(e) => setScheduledAt(e.target.value)}
                className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-sm"
              />
            )}

            {canEdit && (
              <button
                type="submit"
                disabled={sending || !selectedTemplateId}
                className="px-5 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] min-h-[44px] disabled:opacity-40"
              >
                {sending
                  ? "..."
                  : sendMode === "SCHEDULED"
                  ? isRtl
                    ? "جدولة الإشعار"
                    : "Schedule Push Campaign"
                  : isRtl
                  ? "إرسال الإشعار الآن"
                  : "Send Push Notification Now"}
              </button>
            )}
          </form>
        </AdminCard>
      ) : (
        <div className="space-y-4">
          {canEdit && (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => setEditingTemplate({ key: "", title: "", body: "" })}
                className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#ED1C24] text-white rounded-[10px] text-xs font-semibold"
              >
                <Plus size={15} strokeWidth={1.75} />
                <span>{isRtl ? "قالب إشعار جديد" : "New Push Template"}</span>
              </button>
            </div>
          )}

          {templates.length === 0 ? (
            <EmptyState icon={<Bell size={20} strokeWidth={1.75} />} title={t.common.noData} />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {templates.map((tpl) => (
                <AdminCard key={tpl.id} className="space-y-2">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-bold text-[#111111]">{tpl.title}</h3>
                    <StatusChip
                      label={tpl.isSystem ? "SYSTEM" : "CAMPAIGN"}
                      tone={tpl.isSystem ? "neutral" : "active"}
                    />
                  </div>
                  <p className="text-xs text-[#6B6B6B]">{tpl.body}</p>
                  <p className="text-[11px] text-[#6B6B6B]" dir="ltr">
                    {tpl.key}
                  </p>
                </AdminCard>
              ))}
            </div>
          )}
        </div>
      )}

      {editingTemplate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="bg-white border border-[#E8E8E8] rounded-2xl max-w-md w-full p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
              <h3 className="text-base font-bold">{isRtl ? "قالب جديد" : "New Push Template"}</h3>
              <button type="button" onClick={() => setEditingTemplate(null)}>
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>
            <form onSubmit={handleSaveTemplate} className="space-y-3">
              <input
                type="text"
                required
                placeholder="KEY_NAME"
                value={editingTemplate.key || ""}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, key: e.target.value })}
                className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-sm"
              />
              <input
                type="text"
                required
                placeholder="Notification Title"
                value={editingTemplate.title || ""}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, title: e.target.value })}
                className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-sm"
              />
              <textarea
                rows={3}
                required
                placeholder="Body text..."
                value={editingTemplate.body || ""}
                onChange={(e) => setEditingTemplate({ ...editingTemplate, body: e.target.value })}
                className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-sm"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingTemplate(null)}
                  className="px-4 py-2 border border-[#E8E8E8] rounded-[10px] text-xs font-semibold"
                >
                  {t.common.cancel}
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-[#ED1C24] text-white rounded-[10px] text-xs font-semibold"
                >
                  {t.common.save}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
