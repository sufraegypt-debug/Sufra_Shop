"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  CardsSkeleton,
  ErrorState,
  StatusChip,
} from "../_components/AdminPrimitives";
import { canManageRolesAndSettings } from "@/lib/admin/roles";
import {
  Mail,
  ShieldCheck,
  LogOut,
  Send,
  KeyRound,
  AlertTriangle,
} from "lucide-react";

interface SettingsPayload {
  transactionalFromEmail: string;
  transactionalFromName: string;
  transactionalReplyTo: string;
  marketingFromEmail: string;
  marketingFromName: string;
  ceoEmail: string;
  supportDomainVerified: boolean;
  helloDomainVerified: boolean;
  dmarcPolicy: string;
  resendDomains?: Array<{ name: string; status: string }>;
}

export default function AdminSettingsPage() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const router = useRouter();
  const canEditSettings = canManageRolesAndSettings(user.role);
  const canManage2fa = ["ADMIN", "OWNER", "MANAGER"].includes(user.role);

  const [settings, setSettings] = useState<SettingsPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [sendingTest, setSendingTest] = useState<"TRANSACTIONAL" | "MARKETING" | null>(null);

  // 2FA TOTP Setup State
  const [twoFaEnabled, setTwoFaEnabled] = useState(Boolean(user.twoFactorEnabled));
  const [setupData, setSetupData] = useState<{ secret: string; otpauthUri: string } | null>(null);
  const [totpInput, setTotpInput] = useState("");
  const [secLoading, setSecLoading] = useState(false);

  const loadSettings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch("/api/v1/admin/settings");
      const json = await res.json();
      if (json.success) {
        setSettings(json.data);
      } else {
        setError(json.message || t.common.loadError);
      }
    } catch {
      setError(t.common.loadError);
    } finally {
      setLoading(false);
    }
  }, [t.common.loadError]);

  useEffect(() => {
    let active = true;
    queueMicrotask(() => {
      if (active) void loadSettings();
    });
    return () => {
      active = false;
    };
  }, [loadSettings]);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const res = await fetch("/api/v1/admin/settings", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          transactionalFromEmail: settings.transactionalFromEmail,
          transactionalFromName: settings.transactionalFromName,
          transactionalReplyTo: settings.transactionalReplyTo,
          marketingFromEmail: settings.marketingFromEmail,
          marketingFromName: settings.marketingFromName,
          dmarcPolicy: settings.dmarcPolicy,
          supportDomainVerified: settings.supportDomainVerified,
          helloDomainVerified: settings.helloDomainVerified,
        }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: isRtl ? "تم حفظ الإعدادات" : "Settings saved" });
        await loadSettings();
      } else {
        pushToast({ variant: "error", title: json.message || "Error" });
      }
    } finally {
      setSaving(false);
    }
  };

  const handleSendTest = async (channel: "TRANSACTIONAL" | "MARKETING") => {
    setSendingTest(channel);
    try {
      const res = await fetch("/api/v1/admin/settings/test-email", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel }),
      });
      const json = await res.json();
      if (json.success) {
        pushToast({ variant: "success", title: json.message || "Test dispatched" });
      } else {
        pushToast({ variant: "error", title: json.message || "Test send failed" });
      }
    } finally {
      setSendingTest(null);
    }
  };

  const handle2faAction = async (action: "SETUP" | "ENABLE" | "DISABLE") => {
    setSecLoading(true);
    try {
      const res = await fetch("/api/v1/admin/security/2fa", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, code: totpInput }),
      });
      const json = await res.json();
      if (json.success) {
        if (action === "SETUP") {
          setSetupData(json.data);
        } else if (action === "ENABLE") {
          setTwoFaEnabled(true);
          setSetupData(null);
          setTotpInput("");
          pushToast({ variant: "success", title: isRtl ? "تم تفعيل التحقق الثنائي" : "2FA enabled" });
        } else {
          setTwoFaEnabled(false);
          setTotpInput("");
          pushToast({ variant: "success", title: isRtl ? "تم تعطيل التحقق الثنائي" : "2FA disabled" });
        }
      } else {
        pushToast({ variant: "error", title: json.message || "2FA error" });
      }
    } finally {
      setSecLoading(false);
    }
  };

  const handleSignOutEverywhere = async () => {
    setSecLoading(true);
    try {
      const res = await fetch("/api/v1/admin/security/sign-out-everywhere", {
        method: "POST",
      });
      if (res.ok) {
        router.replace(`/${locale}/login?next=/admin`);
      }
    } finally {
      setSecLoading(false);
    }
  };

  if (loading) return <CardsSkeleton count={2} />;
  if (error || !settings) {
    return (
      <ErrorState
        message={error || t.common.loadError}
        retryLabel={t.common.retry}
        onRetry={loadSettings}
      />
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
          {t.nav.items.settings}
        </h1>
        <p className="text-sm text-[#6B6B6B] mt-0.5">
          {isRtl
            ? "إعدادات عناوين البريد الإلكتروني (support@ و hello@)، حالة التوثيق، والأمان الثنائي."
            : "Configure support@sufra.site & hello@sufra.site senders, DNS verification status, 2FA, and active sessions."}
        </p>
      </div>

      {/* Section 10: Email Senders & Domain */}
      <AdminCard className="space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#E8E8E8] pb-3.5">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-[10px] bg-[#ED1C24]/10 text-[#ED1C24] flex items-center justify-center">
              <Mail size={18} strokeWidth={1.75} />
            </div>
            <div>
              <h2 className="text-base font-bold text-[#111111]">
                {isRtl ? "نطاقات وعناوين الإرسال البريدي" : "Email Sending Domains & Addresses"}
              </h2>
              <p className="text-xs text-[#6B6B6B]">
                ceo@sufra.site preserved unchanged
              </p>
            </div>
          </div>

          {settings.resendDomains && settings.resendDomains.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {settings.resendDomains.map((d) => (
                <StatusChip
                  key={d.name}
                  label={`${d.name}: ${d.status}`}
                  tone={d.status === "verified" ? "active" : "lowStock"}
                />
              ))}
            </div>
          )}
        </div>

        <form onSubmit={handleSaveSettings} className="space-y-5">
          {/* Transactional */}
          <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#111111]">
                  {isRtl ? "البريد التشغيلي (Transactional)" : "Transactional Mail (Orders, Auth, Support)"}
                </h3>
                <StatusChip
                  label={settings.supportDomainVerified ? "VERIFIED" : "CHECK DNS"}
                  tone={settings.supportDomainVerified ? "active" : "lowStock"}
                />
              </div>
              {canEditSettings && (
                <button
                  type="button"
                  disabled={sendingTest === "TRANSACTIONAL"}
                  onClick={() => handleSendTest("TRANSACTIONAL")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                >
                  <Send size={13} strokeWidth={1.75} />
                  <span>{isRtl ? "إرسال تجربة من support@" : "Send Test (support@)"}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">From Email</label>
                <input
                  type="email"
                  disabled={!canEditSettings}
                  value={settings.transactionalFromEmail}
                  onChange={(e) =>
                    setSettings({ ...settings, transactionalFromEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8E8E8] bg-white rounded-[8px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Display Name</label>
                <input
                  type="text"
                  disabled={!canEditSettings}
                  value={settings.transactionalFromName}
                  onChange={(e) =>
                    setSettings({ ...settings, transactionalFromName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8E8E8] bg-white rounded-[8px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Reply-To Address</label>
                <input
                  type="email"
                  disabled={!canEditSettings}
                  value={settings.transactionalReplyTo}
                  onChange={(e) =>
                    setSettings({ ...settings, transactionalReplyTo: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8E8E8] bg-white rounded-[8px] text-sm"
                />
              </div>
            </div>
          </div>

          {/* Marketing */}
          <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-4 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-bold text-[#111111]">
                  {isRtl ? "البريد التسويقي والحملات (Marketing)" : "Marketing & Campaigns"}
                </h3>
                <StatusChip
                  label={settings.helloDomainVerified ? "VERIFIED" : "CHECK DNS"}
                  tone={settings.helloDomainVerified ? "active" : "lowStock"}
                />
              </div>
              {canEditSettings && (
                <button
                  type="button"
                  disabled={sendingTest === "MARKETING"}
                  onClick={() => handleSendTest("MARKETING")}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                >
                  <Send size={13} strokeWidth={1.75} />
                  <span>{isRtl ? "إرسال تجربة من hello@" : "Send Test (hello@)"}</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">From Email</label>
                <input
                  type="email"
                  disabled={!canEditSettings}
                  value={settings.marketingFromEmail}
                  onChange={(e) =>
                    setSettings({ ...settings, marketingFromEmail: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8E8E8] bg-white rounded-[8px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Display Name</label>
                <input
                  type="text"
                  disabled={!canEditSettings}
                  value={settings.marketingFromName}
                  onChange={(e) =>
                    setSettings({ ...settings, marketingFromName: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-[#E8E8E8] bg-white rounded-[8px] text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">DMARC Policy Record</label>
                <input
                  type="text"
                  dir="ltr"
                  disabled={!canEditSettings}
                  value={settings.dmarcPolicy}
                  onChange={(e) => setSettings({ ...settings, dmarcPolicy: e.target.value })}
                  className="w-full px-3 py-2 border border-[#E8E8E8] bg-white rounded-[8px] text-xs font-mono"
                />
              </div>
            </div>
          </div>

          {canEditSettings && (
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-4 text-xs">
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={settings.supportDomainVerified}
                    onChange={(e) =>
                      setSettings({ ...settings, supportDomainVerified: e.target.checked })
                    }
                  />
                  <span>support@sufra.site Verified</span>
                </label>
                <label className="inline-flex items-center gap-2 font-semibold">
                  <input
                    type="checkbox"
                    checked={settings.helloDomainVerified}
                    onChange={(e) =>
                      setSettings({ ...settings, helloDomainVerified: e.target.checked })
                    }
                  />
                  <span>hello@sufra.site Verified</span>
                </label>
              </div>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2.5 bg-[#ED1C24] hover:bg-[#D3161D] text-white text-sm font-semibold rounded-[10px] min-h-[44px]"
              >
                {saving ? t.common.saving : t.common.save}
              </button>
            </div>
          )}
        </form>
      </AdminCard>

      {/* Section 14: 2FA & Sign Out Everywhere */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <AdminCard className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3">
            <div className="flex items-center gap-2.5">
              <ShieldCheck size={18} strokeWidth={1.75} className="text-[#ED1C24]" />
              <h2 className="text-base font-bold text-[#111111]">
                {isRtl ? "التحقق الثنائي (2FA)" : "Two-Factor Authentication"}
              </h2>
            </div>
            <StatusChip
              label={twoFaEnabled ? t.statuses.ACTIVE : t.statuses.INACTIVE}
              tone={twoFaEnabled ? "active" : "inactive"}
            />
          </div>

          {!canManage2fa ? (
            <p className="text-xs text-[#6B6B6B]">
              {isRtl
                ? "التحقق الثنائي متاح لحسابات المالك والمدير."
                : "TOTP 2FA configuration applies to Owner and Manager accounts."}
            </p>
          ) : twoFaEnabled ? (
            <div className="space-y-3 text-xs">
              <p className="text-[#6B6B6B]">
                {isRtl
                  ? "حسابك محمي برمز تحقق مكوّن من 6 أرقام عند تسجيل الدخول."
                  : "Your account is protected by a 6-digit authenticator code on sign-in."}
              </p>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  value={totpInput}
                  onChange={(e) => setTotpInput(e.target.value)}
                  placeholder="6-digit code to disable"
                  className="px-3 py-2 border border-[#E8E8E8] rounded-[8px] text-sm w-48"
                />
                <button
                  type="button"
                  disabled={secLoading}
                  onClick={() => handle2faAction("DISABLE")}
                  className="px-4 py-2 border border-[#ED1C24] text-[#ED1C24] rounded-[8px] font-semibold"
                >
                  {isRtl ? "تعطيل 2FA" : "Disable 2FA"}
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-3 text-xs">
              {!setupData ? (
                <button
                  type="button"
                  disabled={secLoading}
                  onClick={() => handle2faAction("SETUP")}
                  className="inline-flex items-center gap-2 px-4 py-2.5 bg-[#111111] text-white rounded-[10px] font-semibold"
                >
                  <KeyRound size={15} strokeWidth={1.75} />
                  <span>{isRtl ? "إعداد تطبيق المصادقة" : "Set Up Authenticator App"}</span>
                </button>
              ) : (
                <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-4 space-y-3">
                  <p className="font-bold text-[#111111]">
                    {isRtl ? "أدخل هذا المفتاح في Google Authenticator أو 1Password:" : "Add this secret to your authenticator app:"}
                  </p>
                  <code dir="ltr" className="block p-2.5 bg-white border border-[#E8E8E8] rounded font-mono text-xs select-all break-all">
                    {setupData.secret}
                  </code>
                  <div className="flex items-center gap-2">
                    <input
                      type="text"
                      inputMode="numeric"
                      maxLength={6}
                      value={totpInput}
                      onChange={(e) => setTotpInput(e.target.value)}
                      placeholder="123456"
                      className="px-3 py-2 border border-[#E8E8E8] bg-white rounded-[8px] text-sm w-36 tabular-nums"
                    />
                    <button
                      type="button"
                      disabled={secLoading || totpInput.trim().length !== 6}
                      onClick={() => handle2faAction("ENABLE")}
                      className="px-4 py-2 bg-[#ED1C24] text-white rounded-[8px] font-semibold disabled:opacity-40"
                    >
                      {isRtl ? "تأكيد وتفعيل" : "Verify & Enable"}
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}
        </AdminCard>

        <AdminCard className="space-y-4">
          <div className="flex items-center gap-2.5 border-b border-[#E8E8E8] pb-3">
            <AlertTriangle size={18} strokeWidth={1.75} className="text-[#ED1C24]" />
            <h2 className="text-base font-bold text-[#111111]">
              {isRtl ? "الجلسات النشطة والأمان" : "Session Security"}
            </h2>
          </div>
          <p className="text-xs text-[#6B6B6B]">
            {isRtl
              ? "إلغاء جميع الجلسات المفتوحة فوراً على كل الأجهزة والمتصفحات لحسابك."
              : "Revokes all active JWT sessions across every browser and device immediately."}
          </p>
          <button
            type="button"
            disabled={secLoading}
            onClick={handleSignOutEverywhere}
            className="inline-flex items-center gap-2 px-4 py-2.5 border border-[#ED1C24] text-[#ED1C24] hover:bg-[#ED1C24]/5 rounded-[10px] text-sm font-semibold min-h-[44px]"
          >
            <LogOut size={16} strokeWidth={1.75} />
            <span>{isRtl ? "تسجيل الخروج من كل الأجهزة" : "Sign out everywhere"}</span>
          </button>
        </AdminCard>
      </div>
    </div>
  );
}
