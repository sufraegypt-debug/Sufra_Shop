"use client";

import React, { useEffect, useState, useCallback, useMemo, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  ErrorState,
  StatusChip,
  SummaryStrip,
  TableSkeleton,
  resolveOrderTone,
} from "../_components/AdminPrimitives";
import {
  formatCairoDateTime,
  formatNumberLatin,
} from "@/lib/admin/format";
import { canManageMarketing } from "@/lib/admin/roles";
import {
  validateEmailTemplateContent,
  renderEmailPreview,
} from "@/lib/modules/notifications/emailRenderer";
import {
  Mail,
  Send,
  FileCode2,
  ListChecks,
  Plus,
  Copy,
  Eye,
  Archive,
  Monitor,
  Smartphone,
  Download,
  RefreshCw,
  AlertTriangle,
} from "lucide-react";

interface EmailTemplateRow {
  id: string;
  key: string;
  name: string;
  subject: string;
  subjectEn: string;
  subjectAr: string | null;
  htmlBody: string;
  bodyEn: string;
  bodyAr: string | null;
  placeholders: string[];
  isSystem: boolean;
  isMarketing: boolean;
  sentCount: number;
  lastSentAt: string | null;
  updatedAt: string;
  updatedBy: { id: string; fullName: string } | null;
}

interface SentLogRow {
  id: string;
  recipientEmail: string;
  subject: string;
  fromAddress: string | null;
  audienceSource: string;
  locale: string;
  status: "QUEUED" | "SENT" | "FAILED" | "BOUNCED";
  error: string | null;
  adminTriggeredBy: string;
  sentAt: string | null;
  createdAt: string;
  template: { key: string; name: string; isSystem: boolean };
}

function AdminEmailsInner() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEdit = canManageMarketing(user.role);
  const router = useRouter();
  const searchParams = useSearchParams();

  const initialTab =
    (searchParams.get("tab") as "composer" | "templates" | "history") || "templates";
  const [activeTab, setActiveTab] = useState<"composer" | "templates" | "history">(initialTab);

  const [templates, setTemplates] = useState<EmailTemplateRow[]>([]);
  const [logs, setLogs] = useState<SentLogRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Split-screen Template Editor state (default visible in Templates tab when a template is selected)
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editorLang, setEditorLang] = useState<"ar" | "en">("ar");
  const [previewDevice, setPreviewDevice] = useState<"desktop" | "mobile">("desktop");
  const [narrowPaneTab, setNarrowPaneTab] = useState<"preview" | "source">("preview");
  const [tplForm, setTplForm] = useState({
    key: "",
    name: "",
    subjectEn: "",
    subjectAr: "",
    bodyEn: `<div style="font-family:Poppins,Arial,sans-serif;padding:24px;background:#FFFFFF;border:1px solid #E8E8E8;border-radius:12px;">\n  <h2 style="color:#ED1C24;">Hello {{fullName}}</h2>\n  <p>Order #{{orderNumber}} — Total {{totalAmount}} EGP</p>\n  <p style="font-size:12px;"><a href="{{unsubscribeUrl}}">Unsubscribe</a></p>\n</div>`,
    bodyAr: `<div dir="rtl" style="font-family:Almarai,Tahoma,Arial,sans-serif;padding:24px;background:#FFFFFF;border:1px solid #E8E8E8;border-radius:12px;text-align:right;">\n  <h2 style="color:#ED1C24;">أهلاً {{fullName}}</h2>\n  <p>عرض خاص على وجبات سفرة الطازجة.</p>\n  <p style="font-size:12px;"><a href="{{unsubscribeUrl}}">إلغاء الاشتراك</a></p>\n</div>`,
    placeholders: ["fullName", "orderNumber", "totalAmount", "unsubscribeUrl"],
    isMarketing: true,
    isSystem: false,
  });
  const [sampleVars, setSampleVars] = useState<Record<string, string>>({
    fullName: "أحمد حسن / Ahmed Hassan",
    customerName: "أحمد حسن",
    orderNumber: "SUFRA-1042",
    items: "2× حواوشي عائلي",
    totalAmount: "310.00",
    paymentMethod: "COD",
    code: "482910",
    date: "6 Dec 2026",
    unsubscribeUrl: "https://sufra.site/api/v1/emails/unsubscribe?email=sample@sufra.site&sig=demo",
  });
  const [debouncedPreview, setDebouncedPreview] = useState({ subject: "", html: "" });
  const [savingTemplate, setSavingTemplate] = useState(false);
  const [sendingTest, setSendingTest] = useState(false);

  // Campaign Composer state
  const incomingAudience = searchParams.get("audience") || "NEWSLETTER_SUBSCRIBERS";
  const incomingUserIds = searchParams.get("userIds") || "";
  const [campaignTemplateId, setCampaignTemplateId] = useState("");
  const [audienceType, setAudienceType] = useState<string>(incomingAudience);
  const [manualEmails, setManualEmails] = useState("");
  const [dryRunResult, setDryRunResult] = useState<{
    recipientCount: number;
    firstThreeRecipients: Array<{ fullName: string; email: string; locale: string }>;
    previewSubject: string;
    previewHtml: string;
  } | null>(null);
  const [reviewing, setReviewing] = useState(false);
  const [sendingCampaign, setSendingCampaign] = useState(false);

  // History log filters
  const [logStatus, setLogStatus] = useState(searchParams.get("status") || "");
  const [logSearch, setLogSearch] = useState("");

  const loadTemplatesAndLogs = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const logParams = new URLSearchParams({ limit: "50" });
      if (logStatus) logParams.set("status", logStatus);
      if (logSearch.trim()) logParams.set("search", logSearch.trim());

      const [tplRes, logRes] = await Promise.all([
        fetch("/api/v1/admin/email-templates"),
        fetch(`/api/v1/admin/emails/sent?${logParams.toString()}`),
      ]);
      const tplJson = await tplRes.json();
      const logJson = await logRes.json();

      if (tplJson.success) {
        setTemplates(tplJson.data);
        if (tplJson.data.length > 0 && !campaignTemplateId) {
          const marketing = tplJson.data.find((x: EmailTemplateRow) => !x.isSystem);
          setCampaignTemplateId((marketing || tplJson.data[0]).id);
        }
        if (tplJson.data.length > 0 && !editingId) {
          const first = tplJson.data[0] as EmailTemplateRow;
          setEditingId(first.id);
          setTplForm({
            key: first.key,
            name: first.name,
            subjectEn: first.subjectEn || first.subject,
            subjectAr: first.subjectAr || "",
            bodyEn: first.bodyEn || first.htmlBody,
            bodyAr: first.bodyAr || "",
            placeholders:
              first.placeholders.length > 0
                ? first.placeholders
                : ["fullName", "unsubscribeUrl"],
            isMarketing: first.isMarketing,
            isSystem: first.isSystem,
          });
        }
      }
      if (logJson.success) {
        setLogs(logJson.data);
      }
    } catch {
      setError(t.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [logStatus, logSearch, campaignTemplateId, editingId, t.common.loadError]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadTemplatesAndLogs();
    });
    return () => {
      active = false;
    };
  }, [loadTemplatesAndLogs]);

  // 300ms Debounced live preview rendering
  useEffect(() => {
    const timer = setTimeout(() => {
      const subj =
        editorLang === "ar" && tplForm.subjectAr ? tplForm.subjectAr : tplForm.subjectEn;
      const body =
        editorLang === "ar" && tplForm.bodyAr ? tplForm.bodyAr : tplForm.bodyEn;
      const rendered = renderEmailPreview({
        subject: subj,
        htmlBody: body,
        variables: sampleVars,
        dir: editorLang === "ar" ? "rtl" : "ltr",
      });
      setDebouncedPreview({ subject: rendered.subject, html: rendered.html });
    }, 300);
    return () => clearTimeout(timer);
  }, [tplForm, editorLang, sampleVars]);

  const liveValidation = useMemo(
    () =>
      validateEmailTemplateContent({
        subjectEn: tplForm.subjectEn,
        subjectAr: tplForm.subjectAr,
        bodyEn: tplForm.bodyEn,
        bodyAr: tplForm.bodyAr,
        isMarketing: !tplForm.isSystem && tplForm.isMarketing,
        declaredPlaceholders: tplForm.placeholders,
      }),
    [tplForm]
  );

  const selectTemplateForEdit = (tpl: EmailTemplateRow) => {
    setEditingId(tpl.id);
    setTplForm({
      key: tpl.key,
      name: tpl.name,
      subjectEn: tpl.subjectEn || tpl.subject,
      subjectAr: tpl.subjectAr || "",
      bodyEn: tpl.bodyEn || tpl.htmlBody,
      bodyAr: tpl.bodyAr || "",
      placeholders:
        tpl.placeholders.length > 0 ? tpl.placeholders : ["fullName", "unsubscribeUrl"],
      isMarketing: tpl.isMarketing,
      isSystem: tpl.isSystem,
    });
    setActiveTab("templates");
  };

  const handleDuplicateTemplate = async (tpl: EmailTemplateRow) => {
    const newKey = `${tpl.key}_COPY_${Date.now().toString().slice(-4)}`;
    const res = await fetch("/api/v1/admin/email-templates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        key: newKey,
        name: `${tpl.name} (Copy)`,
        subjectEn: tpl.subjectEn || tpl.subject,
        subjectAr: tpl.subjectAr,
        bodyEn: tpl.bodyEn || tpl.htmlBody,
        bodyAr: tpl.bodyAr,
        placeholders: tpl.placeholders,
        isMarketing: true,
      }),
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم نسخ القالب" : "Template duplicated" });
      await loadTemplatesAndLogs();
    } else {
      pushToast({ variant: "error", title: json.message || "Duplicate failed" });
    }
  };

  const handleSaveTemplate = async () => {
    if (!liveValidation.valid) {
      pushToast({ variant: "error", title: liveValidation.errors[0] });
      return;
    }
    setSavingTemplate(true);
    try {
      const url = editingId
        ? `/api/v1/admin/email-templates/${editingId}`
        : "/api/v1/admin/email-templates";
      const method = editingId ? "PATCH" : "POST";
      const res = await fetch(url, {
        method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          key: tplForm.key,
          name: tplForm.name,
          subjectEn: tplForm.subjectEn,
          subjectAr: tplForm.subjectAr || null,
          bodyEn: tplForm.bodyEn,
          bodyAr: tplForm.bodyAr || null,
          placeholders: tplForm.placeholders,
          isMarketing: tplForm.isMarketing,
        }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم حفظ القالب" : "Template saved" });
        if (!editingId && json.data?.id) setEditingId(json.data.id);
        await loadTemplatesAndLogs();
      } else {
        pushToast({ variant: "error", title: json.message || "Validation failed" });
      }
    } finally {
      setSavingTemplate(false);
    }
  };

  const handleSendTestToMyself = async () => {
    setSendingTest(true);
    try {
      const subj =
        editorLang === "ar" && tplForm.subjectAr ? tplForm.subjectAr : tplForm.subjectEn;
      const body =
        editorLang === "ar" && tplForm.bodyAr ? tplForm.bodyAr : tplForm.bodyEn;
      const res = await fetch("/api/v1/admin/emails/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          subject: subj || "Sufra Email Test",
          htmlBody: body,
          variables: sampleVars,
          locale: editorLang,
          isMarketing: !tplForm.isSystem && tplForm.isMarketing,
        }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({
          variant: "success",
          title: json.message || `Test sent to ${user.email}`,
        });
      } else {
        pushToast({ variant: "error", title: json.message || "Test send failed" });
      }
    } finally {
      setSendingTest(false);
    }
  };

  const buildAudiencePayload = () => {
    if (audienceType === "SPECIFIC_USERS") {
      return {
        type: "SPECIFIC_USERS",
        userIds: incomingUserIds.split(",").map((s) => s.trim()).filter(Boolean),
      };
    }
    if (audienceType === "USERS_FILTER") {
      return {
        type: "USERS_FILTER",
        filters: {
          search: searchParams.get("search") || undefined,
          hasOrders: (searchParams.get("hasOrders") as "all" | "yes" | "no") || "all",
          consent: (searchParams.get("consent") as "all" | "yes" | "no") || "yes",
          from: searchParams.get("from") || undefined,
          to: searchParams.get("to") || undefined,
        },
      };
    }
    if (audienceType === "MANUAL_PASTE") {
      return { type: "MANUAL_PASTE", manualEmails };
    }
    return { type: audienceType };
  };

  const handleReviewCampaign = async () => {
    if (!campaignTemplateId) return;
    setReviewing(true);
    try {
      const res = await fetch("/api/v1/admin/emails/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: campaignTemplateId,
          dryRun: true,
          audience: buildAudiencePayload(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        setDryRunResult(json.data);
      } else {
        pushToast({ variant: "error", title: json.message || "Review failed" });
      }
    } finally {
      setReviewing(false);
    }
  };

  const handleConfirmSendCampaign = async () => {
    if (!campaignTemplateId) return;
    setSendingCampaign(true);
    try {
      const res = await fetch("/api/v1/admin/emails/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          templateId: campaignTemplateId,
          dryRun: false,
          audience: buildAudiencePayload(),
        }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: json.message || "Campaign sent" });
        setDryRunResult(null);
        setActiveTab("history");
        await loadTemplatesAndLogs();
      } else {
        pushToast({ variant: "error", title: json.message || "Campaign send failed" });
      }
    } finally {
      setSendingCampaign(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.emails}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "محرر القوالب الثنائي اللغة مع معاينة حية، اختبارات الإرسال، وسجل التسليم."
              : "Split-screen bilingual template studio, test dispatch, queued campaigns, and delivery log."}
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {[
            { id: "templates", label: isRtl ? "القوالب والمعاينة" : "Templates & Preview", icon: FileCode2 },
            { id: "composer", label: isRtl ? "إرسال حملة" : "Campaign Composer", icon: Send },
            { id: "history", label: isRtl ? "سجل التسليم" : "Delivery Log", icon: ListChecks },
          ].map((tb) => {
            const Icon = tb.icon;
            return (
              <button
                key={tb.id}
                type="button"
                onClick={() => {
                  setActiveTab(tb.id as "composer" | "templates" | "history");
                  router.replace(`/admin/emails?tab=${tb.id}`, { scroll: false });
                }}
                className={`inline-flex items-center gap-2 px-4 py-2 rounded-[10px] text-xs font-bold min-h-[42px] ${
                  activeTab === tb.id
                    ? "bg-[#ED1C24] text-white"
                    : "bg-white border border-[#E8E8E8] text-[#111111] hover:bg-[#FAFAFA]"
                }`}
              >
                <Icon size={15} strokeWidth={1.75} />
                <span>{tb.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "القوالب النشطة" : "Active Templates", value: formatNumberLatin(templates.length, 0) },
          { label: isRtl ? "تم الإرسال (آخر 50)" : "Sent (recent 50)", value: formatNumberLatin(logs.filter((l) => l.status === "SENT").length, 0) },
          {
            label: t.statuses.FAILED,
            value: formatNumberLatin(logs.filter((l) => l.status === "FAILED").length, 0),
            highlight: logs.some((l) => l.status === "FAILED"),
          },
          { label: isRtl ? "مرسل الحملات" : "Marketing From", value: "hello@sufra.site" },
        ]}
      />

      {loading ? (
        <TableSkeleton rows={5} cols={6} />
      ) : error ? (
        <ErrorState message={error} retryLabel={t.common.retry} onRetry={loadTemplatesAndLogs} />
      ) : (
        <>
          {/* TAB 1: SPLIT-SCREEN TEMPLATE EDITOR + LIST */}
          {activeTab === "templates" && (
            <div className="space-y-6">
              {/* Template List Table */}
              <AdminCard noPadding className="overflow-hidden">
                <div className="px-5 py-3.5 border-b border-[#E8E8E8] flex items-center justify-between">
                  <h2 className="text-sm font-bold text-[#111111]">
                    {isRtl ? "قائمة القوالب" : "Templates"}
                  </h2>
                  {canEdit && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingId(null);
                        setTplForm({
                          key: "PROMO_" + Date.now().toString().slice(-4),
                          name: "New Campaign Template",
                          subjectEn: "Fresh Offer for {{fullName}}",
                          subjectAr: "عرض جديد لك يا {{fullName}}",
                          bodyEn: `<div style="font-family:Poppins,Arial,sans-serif;padding:24px;background:#FFFFFF;border:1px solid #E8E8E8;border-radius:12px;">\n  <h2 style="color:#ED1C24;">Hello {{fullName}}</h2>\n  <p>Discover this week's Sufra boxes.</p>\n  <p style="font-size:12px;"><a href="{{unsubscribeUrl}}">Unsubscribe</a></p>\n</div>`,
                          bodyAr: `<div dir="rtl" style="font-family:Almarai,Tahoma,Arial,sans-serif;padding:24px;background:#FFFFFF;border:1px solid #E8E8E8;border-radius:12px;text-align:right;">\n  <h2 style="color:#ED1C24;">أهلاً {{fullName}}</h2>\n  <p>اكتشف بوكسات سفرة الجديدة لهذا الأسبوع.</p>\n  <p style="font-size:12px;"><a href="{{unsubscribeUrl}}">إلغاء الاشتراك</a></p>\n</div>`,
                          placeholders: ["fullName", "unsubscribeUrl"],
                          isMarketing: true,
                          isSystem: false,
                        });
                      }}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#ED1C24] text-white text-xs font-semibold"
                    >
                      <Plus size={14} strokeWidth={1.75} />
                      <span>{isRtl ? "قالب جديد" : "New Template"}</span>
                    </button>
                  )}
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse text-[13px]">
                    <thead>
                      <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                        <th className="px-4 py-2.5 text-start">{isRtl ? "الاسم والمفتاح" : "Name / Key"}</th>
                        <th className="px-4 py-2.5 text-start">{isRtl ? "العنوان" : "Subject"}</th>
                        <th className="px-4 py-2.5 text-start">{isRtl ? "آخر تعديل" : "Last Edited"}</th>
                        <th className="px-4 py-2.5 text-start">{isRtl ? "الإجمالي" : "Sent"}</th>
                        <th className="px-4 py-2.5 text-start">{isRtl ? "آخر إرسال" : "Last Sent"}</th>
                        <th className="px-4 py-2.5 text-end">{t.common.actions}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E8E8]">
                      {templates.map((tpl) => (
                        <tr
                          key={tpl.id}
                          className={`hover:bg-[#FAFAFA] ${
                            editingId === tpl.id ? "bg-[#ED1C24]/[0.04]" : ""
                          }`}
                        >
                          <td className="px-4 py-3">
                            <p className="font-bold text-[#111111]">{tpl.name}</p>
                            <p className="text-[11px] text-[#6B6B6B]" dir="ltr">
                              {tpl.key} · {tpl.isSystem ? "support@" : "hello@"}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#111111] max-w-xs truncate">
                            {tpl.subjectAr || tpl.subjectEn}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6B6B6B]">
                            <div>{tpl.updatedBy?.fullName || "System"}</div>
                            <div className="text-[11px]">{formatCairoDateTime(tpl.updatedAt, locale)}</div>
                          </td>
                          <td className="px-4 py-3 font-bold tabular-nums">
                            {formatNumberLatin(tpl.sentCount, 0)}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6B6B6B]">
                            {tpl.lastSentAt ? formatCairoDateTime(tpl.lastSentAt, locale) : "—"}
                          </td>
                          <td className="px-4 py-3 text-end whitespace-nowrap">
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => selectTemplateForEdit(tpl)}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white text-xs font-semibold"
                              >
                                <Eye size={13} strokeWidth={1.75} />
                                <span>{isRtl ? "تحرير ومعاينة" : "Edit & Preview"}</span>
                              </button>
                              {canEdit && (
                                <button
                                  type="button"
                                  onClick={() => handleDuplicateTemplate(tpl)}
                                  title={t.common.duplicate}
                                  className="p-1.5 rounded-[8px] border border-[#E8E8E8] bg-white text-[#6B6B6B]"
                                >
                                  <Copy size={13} strokeWidth={1.75} />
                                </button>
                              )}
                              {canEdit && !tpl.isSystem && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await fetch(`/api/v1/admin/email-templates/${tpl.id}`, {
                                      method: "PATCH",
                                      headers: { "Content-Type": "application/json" },
                                      body: JSON.stringify({ archived: true }),
                                    });
                                    await loadTemplatesAndLogs();
                                  }}
                                  title={t.common.archive}
                                  className="p-1.5 rounded-[8px] border border-[#E8E8E8] bg-white text-[#6B6B6B]"
                                >
                                  <Archive size={13} strokeWidth={1.75} />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AdminCard>

              {/* SPLIT-SCREEN TEMPLATE EDITOR + 600px SANDBOXED IFRAME PREVIEW */}
              <div className="space-y-3">
                {/* Mobile Switcher: Preview default */}
                <div className="flex lg:hidden gap-2">
                  <button
                    type="button"
                    onClick={() => setNarrowPaneTab("preview")}
                    className={`flex-1 py-2.5 rounded-[10px] text-xs font-bold ${
                      narrowPaneTab === "preview"
                        ? "bg-[#ED1C24] text-white"
                        : "bg-white border border-[#E8E8E8]"
                    }`}
                  >
                    {t.common.preview}
                  </button>
                  <button
                    type="button"
                    onClick={() => setNarrowPaneTab("source")}
                    className={`flex-1 py-2.5 rounded-[10px] text-xs font-bold ${
                      narrowPaneTab === "source"
                        ? "bg-[#ED1C24] text-white"
                        : "bg-white border border-[#E8E8E8]"
                    }`}
                  >
                    HTML Source
                  </button>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
                  {/* Left: HTML Source & Placeholders */}
                  <AdminCard
                    className={`lg:col-span-6 space-y-4 ${
                      narrowPaneTab === "source" ? "block" : "hidden lg:block"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
                      <div>
                        <h3 className="text-sm font-bold text-[#111111]">
                          {editingId ? tplForm.name : isRtl ? "قالب جديد" : "New Template"}
                        </h3>
                        <p className="text-xs text-[#6B6B6B]">{tplForm.key}</p>
                      </div>
                      <div className="flex rounded-[8px] border border-[#E8E8E8] overflow-hidden text-xs font-bold">
                        <button
                          type="button"
                          onClick={() => setEditorLang("ar")}
                          className={`px-3 py-1.5 ${
                            editorLang === "ar" ? "bg-[#ED1C24] text-white" : "bg-white"
                          }`}
                        >
                          AR
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditorLang("en")}
                          className={`px-3 py-1.5 ${
                            editorLang === "en" ? "bg-[#ED1C24] text-white" : "bg-white"
                          }`}
                        >
                          EN
                        </button>
                      </div>
                    </div>

                    {!editingId && (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold mb-1">Key *</label>
                          <input
                            type="text"
                            value={tplForm.key}
                            onChange={(e) => setTplForm({ ...tplForm, key: e.target.value })}
                            className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[8px] text-xs"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold mb-1">Display Name *</label>
                          <input
                            type="text"
                            value={tplForm.name}
                            onChange={(e) => setTplForm({ ...tplForm, name: e.target.value })}
                            className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[8px] text-xs"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-[#111111] mb-1">
                        {editorLang === "ar" ? "عنوان الرسالة (AR)" : "Subject (EN)"}
                      </label>
                      <input
                        type="text"
                        dir={editorLang === "ar" ? "rtl" : "ltr"}
                        value={editorLang === "ar" ? tplForm.subjectAr : tplForm.subjectEn}
                        onChange={(e) =>
                          setTplForm(
                            editorLang === "ar"
                              ? { ...tplForm, subjectAr: e.target.value }
                              : { ...tplForm, subjectEn: e.target.value }
                          )
                        }
                        className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-sm"
                      />
                    </div>

                    {/* Placeholder Chips */}
                    <div className="space-y-1.5">
                      <span className="text-[11px] font-bold uppercase text-[#6B6B6B]">
                        {isRtl ? "المتغيرات المتاحة (اضغط للإدراج)" : "Declared Placeholders"}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {["fullName", "customerName", "orderNumber", "totalAmount", "paymentMethod", "unsubscribeUrl"].map(
                          (ph) => (
                            <button
                              key={ph}
                              type="button"
                              onClick={() => {
                                const snippet = `{{${ph}}}`;
                                const nextPls = tplForm.placeholders.includes(ph)
                                  ? tplForm.placeholders
                                  : [...tplForm.placeholders, ph];
                                setTplForm((prev) =>
                                  editorLang === "ar"
                                    ? { ...prev, placeholders: nextPls, bodyAr: `${prev.bodyAr}${snippet}` }
                                    : { ...prev, placeholders: nextPls, bodyEn: `${prev.bodyEn}${snippet}` }
                                );
                              }}
                              className="px-2.5 py-1 rounded-full bg-[#FAFAFA] border border-[#E8E8E8] hover:border-[#ED1C24] text-[11px] font-semibold"
                              dir="ltr"
                            >
                              {`{{${ph}}}`}
                            </button>
                          )
                        )}
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-semibold text-[#111111] mb-1">
                        {editorLang === "ar" ? "محتوى HTML (AR)" : "HTML Body (EN)"}
                      </label>
                      <textarea
                        rows={11}
                        dir="ltr"
                        value={editorLang === "ar" ? tplForm.bodyAr : tplForm.bodyEn}
                        onChange={(e) =>
                          setTplForm(
                            editorLang === "ar"
                              ? { ...tplForm, bodyAr: e.target.value }
                              : { ...tplForm, bodyEn: e.target.value }
                          )
                        }
                        className="w-full px-3 py-2.5 border border-[#E8E8E8] rounded-[10px] text-xs font-mono bg-[#FAFAFA]"
                      />
                    </div>

                    {/* Editable Sample Placeholder Values */}
                    <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-3 space-y-2">
                      <p className="text-[11px] font-bold uppercase text-[#6B6B6B]">
                        {isRtl ? "قيم تجريبية للمعاينة" : "Editable Sample Placeholder Values"}
                      </p>
                      <div className="grid grid-cols-2 gap-2">
                        {["fullName", "orderNumber", "totalAmount", "date"].map((k) => (
                          <div key={k}>
                            <label className="text-[10px] text-[#6B6B6B] block">{k}</label>
                            <input
                              type="text"
                              value={sampleVars[k] || ""}
                              onChange={(e) =>
                                setSampleVars((prev) => ({ ...prev, [k]: e.target.value }))
                              }
                              className="w-full px-2 py-1 border border-[#E8E8E8] bg-white rounded text-xs"
                            />
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Validation Errors */}
                    {!liveValidation.valid && (
                      <div className="border border-[#ED1C24] rounded-xl p-3 space-y-1 text-xs text-[#ED1C24]">
                        {liveValidation.errors.map((err, i) => (
                          <div key={i} className="flex items-start gap-2 font-semibold">
                            <AlertTriangle size={14} strokeWidth={1.75} className="shrink-0 mt-0.5" />
                            <span>{err}</span>
                          </div>
                        ))}
                      </div>
                    )}

                    {canEdit && (
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-[#E8E8E8]">
                        <button
                          type="button"
                          disabled={sendingTest}
                          onClick={handleSendTestToMyself}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold min-h-[42px]"
                        >
                          <Mail size={14} strokeWidth={1.75} />
                          <span>
                            {sendingTest
                              ? "..."
                              : isRtl
                              ? `إرسال تجربة إلى ${user.email}`
                              : "Send test to myself"}
                          </span>
                        </button>

                        <button
                          type="button"
                          disabled={savingTemplate || !liveValidation.valid}
                          onClick={handleSaveTemplate}
                          className="px-5 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-xs font-semibold disabled:opacity-40 min-h-[42px]"
                        >
                          {savingTemplate ? t.common.saving : t.common.save}
                        </button>
                      </div>
                    )}
                  </AdminCard>

                  {/* Right: Sandboxed Live Rendered Preview */}
                  <AdminCard
                    className={`lg:col-span-6 space-y-3 ${
                      narrowPaneTab === "preview" ? "block" : "hidden lg:block"
                    }`}
                  >
                    <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
                      <span className="text-xs font-bold uppercase text-[#6B6B6B]">
                        {isRtl ? "معاينة حية معزولة" : "Sandboxed Live Preview"} (600px)
                      </span>
                      <div className="flex items-center gap-1 border border-[#E8E8E8] rounded-[8px] p-0.5">
                        <button
                          type="button"
                          onClick={() => setPreviewDevice("desktop")}
                          className={`p-1.5 rounded-[6px] ${
                            previewDevice === "desktop" ? "bg-[#ED1C24] text-white" : "text-[#6B6B6B]"
                          }`}
                          title="Desktop 600px"
                        >
                          <Monitor size={15} strokeWidth={1.75} />
                        </button>
                        <button
                          type="button"
                          onClick={() => setPreviewDevice("mobile")}
                          className={`p-1.5 rounded-[6px] ${
                            previewDevice === "mobile" ? "bg-[#ED1C24] text-white" : "text-[#6B6B6B]"
                          }`}
                          title="Mobile 375px"
                        >
                          <Smartphone size={15} strokeWidth={1.75} />
                        </button>
                      </div>
                    </div>

                    {/* Mock Inbox Row */}
                    <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-3 space-y-0.5 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-[#111111]">
                          Sufra &lt;{tplForm.isSystem ? "support@sufra.site" : "hello@sufra.site"}&gt;
                        </span>
                        <span className="text-[11px] text-[#6B6B6B]">Just now</span>
                      </div>
                      <p className="font-bold text-[#111111]">{debouncedPreview.subject || "—"}</p>
                    </div>

                    <div className="flex justify-center bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-3 overflow-x-auto">
                      <iframe
                        sandbox=""
                        title="Email Live Preview"
                        srcDoc={debouncedPreview.html}
                        style={{ width: previewDevice === "mobile" ? "375px" : "600px" }}
                        className="h-[460px] bg-white border border-[#E8E8E8] rounded-lg max-w-full transition-all"
                      />
                    </div>
                  </AdminCard>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: CAMPAIGN COMPOSER + MANDATORY REVIEW STEP */}
          {activeTab === "composer" && (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <AdminCard className="lg:col-span-6 space-y-4">
                <h2 className="text-base font-bold text-[#111111]">
                  {isRtl ? "إعداد حملة بريدية" : "Configure Campaign"}
                </h2>

                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "القالب التسويقي *" : "Marketing Template *"}
                  </label>
                  <select
                    value={campaignTemplateId}
                    onChange={(e) => {
                      setCampaignTemplateId(e.target.value);
                      setDryRunResult(null);
                    }}
                    className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                  >
                    {templates
                      .filter((x) => !x.isSystem)
                      .map((tpl) => (
                        <option key={tpl.id} value={tpl.id}>
                          {tpl.name} ({tpl.key})
                        </option>
                      ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#111111] mb-1">
                    {isRtl ? "الجمهور المستهدف *" : "Audience *"}
                  </label>
                  <select
                    value={audienceType}
                    onChange={(e) => {
                      setAudienceType(e.target.value);
                      setDryRunResult(null);
                    }}
                    className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                  >
                    <option value="NEWSLETTER_SUBSCRIBERS">
                      {isRtl ? "مشتركو النشرة الموافقون" : "Consented Newsletter Subscribers"}
                    </option>
                    <option value="ALL_ACTIVE_USERS">
                      {isRtl ? "جميع العملاء الموافقين" : "All Active Consented Users"}
                    </option>
                    <option value="CUSTOMERS_WITH_ORDERS">
                      {isRtl ? "العملاء أصحاب الطلبات (الموافقون)" : "Consented Customers with Orders"}
                    </option>
                    {incomingUserIds && (
                      <option value="SPECIFIC_USERS">
                        {isRtl
                          ? `العملاء المحددون من شاشة المستخدمين (${incomingUserIds.split(",").length})`
                          : `Selected Users (${incomingUserIds.split(",").length})`}
                      </option>
                    )}
                    {searchParams.get("audience") === "USERS_FILTER" && (
                      <option value="USERS_FILTER">
                        {isRtl ? "الشريحة المصفاة من شاشة المستخدمين" : "Filtered Users Segment"}
                      </option>
                    )}
                    <option value="MANUAL_PASTE">
                      {isRtl ? "لصق قائمة عناوين يدوياً" : "Manual Paste of Email Addresses"}
                    </option>
                  </select>
                </div>

                {audienceType === "MANUAL_PASTE" && (
                  <div>
                    <label className="block text-xs font-semibold mb-1">
                      {isRtl ? "الإيميلات (مفصولة بسطر أو فاصلة)" : "Emails (comma or newline separated)"}
                    </label>
                    <textarea
                      rows={4}
                      dir="ltr"
                      value={manualEmails}
                      onChange={(e) => setManualEmails(e.target.value)}
                      placeholder="user1@example.com, user2@example.com"
                      className="w-full px-3 py-2 border border-[#E8E8E8] rounded-[10px] text-xs font-mono"
                    />
                  </div>
                )}

                {canEdit && (
                  <button
                    type="button"
                    disabled={reviewing || !campaignTemplateId}
                    onClick={handleReviewCampaign}
                    className="w-full py-3 bg-[#111111] hover:bg-black text-white rounded-[10px] text-sm font-semibold min-h-[44px] disabled:opacity-40"
                  >
                    {reviewing
                      ? "..."
                      : isRtl
                      ? "مراجعة الجمهور والمعاينة قبل الإرسال"
                      : "Review Audience & Preview"}
                  </button>
                )}
              </AdminCard>

              {/* Review Step Panel */}
              <AdminCard className="lg:col-span-6 space-y-4">
                <h2 className="text-base font-bold text-[#111111]">
                  {isRtl ? "خطوة المراجعة والتأكيد" : "Review & Confirm Step"}
                </h2>
                {!dryRunResult ? (
                  <p className="text-xs text-[#6B6B6B] py-6">
                    {isRtl
                      ? "اضغط على مراجعة الجمهور لعرض العدد الفعلي للمستلمين وأول 3 أسماء ومعاينة الرسالة."
                      : "Click Review Audience to verify recipient count, sample recipients, and rendered HTML."}
                  </p>
                ) : (
                  <div className="space-y-4">
                    <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-4 space-y-2 text-xs">
                      <div className="flex justify-between">
                        <span className="text-[#6B6B6B]">{isRtl ? "عدد المستلمين المؤهلين:" : "Eligible Recipients:"}</span>
                        <span className="font-extrabold text-[#ED1C24] tabular-nums">
                          {formatNumberLatin(dryRunResult.recipientCount, 0)}
                        </span>
                      </div>
                      <div>
                        <span className="text-[#6B6B6B]">{isRtl ? "عنوان الرسالة:" : "Subject:"}</span>{" "}
                        <span className="font-bold">{dryRunResult.previewSubject}</span>
                      </div>
                      {dryRunResult.firstThreeRecipients.length > 0 && (
                        <div className="pt-2 border-t border-[#E8E8E8]">
                          <p className="font-bold text-[#6B6B6B] mb-1">
                            {isRtl ? "أول 3 مستلمين:" : "First 3 recipients:"}
                          </p>
                          {dryRunResult.firstThreeRecipients.map((r, i) => (
                            <p key={i}>
                              {r.fullName} — <span dir="ltr">{r.email}</span> ({r.locale})
                            </p>
                          ))}
                        </div>
                      )}
                    </div>

                    <iframe
                      sandbox=""
                      title="Campaign Review Preview"
                      srcDoc={dryRunResult.previewHtml}
                      className="w-full h-64 border border-[#E8E8E8] rounded-xl bg-white"
                    />

                    <button
                      type="button"
                      disabled={sendingCampaign || dryRunResult.recipientCount === 0}
                      onClick={handleConfirmSendCampaign}
                      className="w-full py-3 bg-[#ED1C24] hover:bg-[#D3161D] text-white rounded-[10px] text-sm font-semibold min-h-[44px] disabled:opacity-40"
                    >
                      {sendingCampaign
                        ? isRtl
                          ? "جاري الإرسال..."
                          : "Dispatching queued campaign..."
                        : isRtl
                        ? `تأكيد وإرسال إلى ${dryRunResult.recipientCount} مستلم`
                        : `Confirm & Send to ${dryRunResult.recipientCount} Recipients`}
                    </button>
                  </div>
                )}
              </AdminCard>
            </div>
          )}

          {/* TAB 3: DELIVERY LOG */}
          {activeTab === "history" && (
            <div className="space-y-4">
              <AdminCard className="p-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3">
                  <input
                    type="search"
                    value={logSearch}
                    onChange={(e) => setLogSearch(e.target.value)}
                    placeholder={isRtl ? "ابحث بالإيميل أو القالب..." : "Search email or template..."}
                    className="h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm w-60"
                  />
                  <select
                    value={logStatus}
                    onChange={(e) => setLogStatus(e.target.value)}
                    className="h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
                  >
                    <option value="">{t.common.all}</option>
                    <option value="SENT">{t.statuses.SENT}</option>
                    <option value="FAILED">{t.statuses.FAILED}</option>
                    <option value="QUEUED">{t.statuses.QUEUED}</option>
                    <option value="BOUNCED">{t.statuses.BOUNCED}</option>
                  </select>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={loadTemplatesAndLogs}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E8E8E8] text-xs font-semibold"
                  >
                    <RefreshCw size={14} strokeWidth={1.75} />
                    <span>{isRtl ? "تحديث" : "Refresh"}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => window.open("/api/v1/admin/emails/sent?export=csv", "_blank")}
                    className="inline-flex items-center gap-1.5 px-3 py-2 rounded-[10px] border border-[#E8E8E8] text-xs font-semibold"
                  >
                    <Download size={14} strokeWidth={1.75} />
                    <span>{t.common.exportCsv}</span>
                  </button>
                </div>
              </AdminCard>

              <AdminCard noPadding className="overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-start border-collapse text-[13px]">
                    <thead>
                      <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                        <th className="px-4 py-3 text-start">{isRtl ? "المستلم" : "Recipient"}</th>
                        <th className="px-4 py-3 text-start">{isRtl ? "القالب والعنوان" : "Template & Subject"}</th>
                        <th className="px-4 py-3 text-start">{isRtl ? "المصدر" : "Audience"}</th>
                        <th className="px-4 py-3 text-start">{isRtl ? "بواسطة" : "Triggered By"}</th>
                        <th className="px-4 py-3 text-start">{t.common.status}</th>
                        <th className="px-4 py-3 text-start">{t.overview.time}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#E8E8E8]">
                      {logs.map((l) => (
                        <tr key={l.id} className="hover:bg-[#FAFAFA]">
                          <td className="px-4 py-3 font-semibold text-[#111111]" dir="ltr">
                            {l.recipientEmail}
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-bold text-[#111111]">{l.subject}</p>
                            <p className="text-xs text-[#6B6B6B]">{l.template.name}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6B6B6B]">{l.audienceSource}</td>
                          <td className="px-4 py-3 text-xs text-[#6B6B6B]">{l.adminTriggeredBy}</td>
                          <td className="px-4 py-3">
                            <StatusChip label={l.status} tone={resolveOrderTone(l.status)} />
                            {l.error && (
                              <p className="text-[11px] text-[#ED1C24] mt-0.5 max-w-xs truncate">
                                {l.error}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3 text-xs text-[#6B6B6B] whitespace-nowrap">
                            {formatCairoDateTime(l.sentAt || l.createdAt, locale)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </AdminCard>
            </div>
          )}
        </>
      )}
    </div>
  );
}

export default function AdminEmailsPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={5} cols={6} />}>
      <AdminEmailsInner />
    </Suspense>
  );
}
