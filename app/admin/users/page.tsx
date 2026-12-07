"use client";

import React, { useEffect, useState, useCallback, Suspense } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { useAdmin } from "../_components/AdminProvider";
import {
  AdminCard,
  EmptyState,
  ErrorState,
  StatusChip,
  SummaryStrip,
  TableSkeleton,
  resolveOrderTone,
} from "../_components/AdminPrimitives";
import EntityHistoryPanel from "../_components/EntityHistoryPanel";
import {
  formatCairoDate,
  formatCairoDateTime,
  formatEgp,
  formatNumberLatin,
} from "@/lib/admin/format";
import { canManageRolesAndSettings, canManageUsers } from "@/lib/admin/roles";
import {
  Users,
  Search,
  Download,
  Mail,
  Copy,
  Eye,
  X,
  ArrowUpDown,
} from "lucide-react";

interface UserListRow {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  locale: string;
  marketingConsent: boolean;
  consentUpdatedAt: string | null;
  createdAt: string;
  ordersCount: number;
  totalSpend: number;
  lastOrderDate: string | null;
  walletBalance: number | null;
}

interface UserDetailPayload {
  id: string;
  fullName: string;
  email: string;
  phone: string | null;
  role: string;
  locale: string;
  marketingConsent: boolean;
  consentUpdatedAt: string | null;
  consentHistory: Array<{ consent: boolean; changedAt: string; source: string }>;
  createdAt: string;
  walletBalance: number | null;
  orders: Array<{
    id: string;
    orderNumber: string;
    status: string;
    paymentStatus: string;
    total: number;
    createdAt: string;
  }>;
  walletTransactions: Array<{
    id: string;
    amount: number;
    type: string;
    direction: string;
    status: string;
    description: string | null;
    createdAt: string;
  }>;
  sentEmails: Array<{
    id: string;
    status: string;
    subject: string | null;
    createdAt: string;
    template: { name: string; key: string };
  }>;
}

function AdminUsersInner() {
  const { user, locale, t, pushToast } = useAdmin();
  const isRtl = locale === "ar";
  const canEditConsent = canManageUsers(user.role);
  const canEditRoles = canManageRolesAndSettings(user.role);
  const router = useRouter();
  const searchParams = useSearchParams();

  const [users, setUsers] = useState<UserListRow[]>([]);
  const [pagination, setPagination] = useState({
    page: 1,
    limit: 25,
    totalPages: 1,
    totalCount: 0,
  });

  const [search, setSearch] = useState(searchParams.get("search") || "");
  const [hasOrders, setHasOrders] = useState(searchParams.get("hasOrders") || "all");
  const [consent, setConsent] = useState(searchParams.get("consent") || "all");
  const [fromDate, setFromDate] = useState(searchParams.get("from") || "");
  const [toDate, setToDate] = useState(searchParams.get("to") || "");
  const [sortBy, setSortBy] = useState(searchParams.get("sortBy") || "createdAt");
  const [sortDir, setSortDir] = useState<"asc" | "desc">(
    (searchParams.get("sortDir") as "asc" | "desc") || "desc"
  );

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [allMatchingSelected, setAllMatchingSelected] = useState(false);

  const [drawerUser, setDrawerUser] = useState<UserDetailPayload | null>(null);
  const [loadingDrawer, setLoadingDrawer] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"profile" | "history">("profile");

  const syncUrl = useCallback(
    (overrides: Record<string, string | number>) => {
      const p = new URLSearchParams();
      const vals = {
        search,
        hasOrders,
        consent,
        from: fromDate,
        to: toDate,
        sortBy,
        sortDir,
        page: 1,
        ...overrides,
      };
      if (String(vals.search).trim()) p.set("search", String(vals.search).trim());
      if (vals.hasOrders !== "all") p.set("hasOrders", String(vals.hasOrders));
      if (vals.consent !== "all") p.set("consent", String(vals.consent));
      if (vals.from) p.set("from", String(vals.from));
      if (vals.to) p.set("to", String(vals.to));
      if (vals.sortBy !== "createdAt") p.set("sortBy", String(vals.sortBy));
      if (vals.sortDir !== "desc") p.set("sortDir", String(vals.sortDir));
      if (Number(vals.page) > 1) p.set("page", String(vals.page));

      const qs = p.toString();
      router.replace(qs ? `/admin/users?${qs}` : "/admin/users", { scroll: false });
    },
    [search, hasOrders, consent, fromDate, toDate, sortBy, sortDir, router]
  );

  const buildFilterQueryParams = useCallback(
    (page = 1) => {
      const p = new URLSearchParams({
        page: String(page),
        limit: "25",
        sortBy,
        sortDir,
      });
      if (search.trim()) p.set("search", search.trim());
      if (hasOrders !== "all") p.set("hasOrders", hasOrders);
      if (consent !== "all") p.set("consent", consent);
      if (fromDate) p.set("from", fromDate);
      if (toDate) p.set("to", toDate);
      return p;
    },
    [search, hasOrders, consent, fromDate, toDate, sortBy, sortDir]
  );

  const fetchUsers = useCallback(
    async (page = 1) => {
      setLoading(true);
      setError(null);
      try {
        const params = buildFilterQueryParams(page);
        const res = await fetch(`/api/v1/admin/users?${params.toString()}`);
        const json = await res.json();
        if (json.success) {
          setUsers(json.data);
          setPagination(json.pagination);
        } else {
          setError(json.message || t.common.loadError);
        }
      } catch {
        setError(t.common.loadError);
      } finally {
        setLoading(false);
      }
    },
    [buildFilterQueryParams, t.common.loadError]
  );

  useEffect(() => {
    let active = true;
    const pg = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    queueMicrotask(() => {
      if (active) void fetchUsers(pg);
    });
    return () => {
      active = false;
    };
  }, [fetchUsers, searchParams]);

  const toggleSort = (col: string) => {
    const nextDir = sortBy === col && sortDir === "desc" ? "asc" : "desc";
    setSortBy(col);
    setSortDir(nextDir);
    syncUrl({ sortBy: col, sortDir: nextDir, page: 1 });
  };

  const toggleAllOnPage = () => {
    setAllMatchingSelected(false);
    if (selectedIds.length === users.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(users.map((u) => u.id));
    }
  };

  const handleCopyEmails = async () => {
    const emailsToCopy = allMatchingSelected
      ? await (async () => {
          const p = buildFilterQueryParams(1);
          p.set("idsOnly", "true");
          const res = await fetch(`/api/v1/admin/users?${p.toString()}`);
          const json = await res.json();
          return (json.data || []).map((u: { email: string }) => u.email);
        })()
      : users.filter((u) => selectedIds.includes(u.id)).map((u) => u.email);

    await navigator.clipboard.writeText(emailsToCopy.join(", "));
    pushToast({
      variant: "success",
      title: isRtl
        ? `تم نسخ ${emailsToCopy.length} بريد إلكتروني`
        : `Copied ${emailsToCopy.length} email(s)`,
    });
  };

  const handleExportCsv = () => {
    const p = buildFilterQueryParams(1);
    p.set("export", "csv");
    if (!allMatchingSelected && selectedIds.length > 0) {
      p.set("ids", selectedIds.join(","));
    }
    window.open(`/api/v1/admin/users?${p.toString()}`, "_blank");
  };

  const handleSendEmailComposer = () => {
    const p = new URLSearchParams({ tab: "composer" });
    if (allMatchingSelected) {
      p.set("audience", "USERS_FILTER");
      if (search.trim()) p.set("search", search.trim());
      if (hasOrders !== "all") p.set("hasOrders", hasOrders);
      if (consent !== "all") p.set("consent", consent);
      if (fromDate) p.set("from", fromDate);
      if (toDate) p.set("to", toDate);
    } else if (selectedIds.length > 0) {
      p.set("audience", "SPECIFIC_USERS");
      p.set("userIds", selectedIds.join(","));
    }
    router.push(`/admin/emails?${p.toString()}`);
  };

  const openDrawer = async (id: string) => {
    setLoadingDrawer(true);
    setDrawerTab("profile");
    try {
      const res = await fetch(`/api/v1/admin/users/${id}`);
      const json = await res.json();
      if (json.success) setDrawerUser(json.data);
    } finally {
      setLoadingDrawer(false);
    }
  };

  const handleToggleConsent = async (u: UserDetailPayload) => {
    const res = await fetch(`/api/v1/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ marketingConsent: !u.marketingConsent }),
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم تحديث الموافقة التسويقية" : "Consent updated" });
      await Promise.all([openDrawer(u.id), fetchUsers(pagination.page)]);
    } else {
      pushToast({ variant: "error", title: json.message || "Error" });
    }
  };

  const handleRoleUpdate = async (u: UserDetailPayload, nextRole: string) => {
    const res = await fetch(`/api/v1/admin/users/${u.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ role: nextRole }),
    });
    const json = await res.json();
    if (json.success) {
      pushToast({ variant: "success", title: isRtl ? "تم تحديث الصلاحية" : "Role updated" });
      await Promise.all([openDrawer(u.id), fetchUsers(pagination.page)]);
    } else {
      pushToast({ variant: "error", title: json.message || "Role update rejected" });
    }
  };

  const selectedCount = allMatchingSelected ? pagination.totalCount : selectedIds.length;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-[#111111]">
            {t.nav.items.users}
          </h1>
          <p className="text-sm text-[#6B6B6B] mt-0.5">
            {isRtl
              ? "إدارة العملاء، الطلبات، المحفظة، الموافقات التسويقية، وتصدير الشرائح."
              : "Search customers, inspect lifetime spend, export filtered segments, and send targeted emails."}
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportCsv}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-[10px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold min-h-[42px]"
        >
          <Download size={15} strokeWidth={1.75} />
          <span>{t.common.exportCsv}</span>
        </button>
      </div>

      <SummaryStrip
        items={[
          { label: isRtl ? "النتائج المطابقة" : "Matching Users", value: formatNumberLatin(pagination.totalCount, 0) },
          {
            label: isRtl ? "لديهم موافقة تسويقية (الصفحة)" : "Consented (page)",
            value: formatNumberLatin(users.filter((u) => u.marketingConsent).length, 0),
          },
          {
            label: isRtl ? "لديهم طلبات (الصفحة)" : "With Orders (page)",
            value: formatNumberLatin(users.filter((u) => u.ordersCount > 0).length, 0),
          },
          {
            label: isRtl ? "المحددون" : "Selected",
            value: formatNumberLatin(selectedCount, 0),
            highlight: selectedCount > 0,
          },
        ]}
      />

      {/* Filter Bar */}
      <AdminCard className="p-4 space-y-3">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
          <div className="md:col-span-4 relative flex items-center">
            <Search size={16} strokeWidth={1.75} className="absolute start-3 text-[#6B6B6B]" />
            <input
              type="search"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setAllMatchingSelected(false);
                syncUrl({ search: e.target.value, page: 1 });
              }}
              placeholder={isRtl ? "الاسم، الإيميل، الهاتف..." : "Search name, email, phone..."}
              className="w-full h-10 ps-9 pe-3 border border-[#E8E8E8] rounded-[10px] text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <select
              value={hasOrders}
              onChange={(e) => {
                setHasOrders(e.target.value);
                setAllMatchingSelected(false);
                syncUrl({ hasOrders: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
            >
              <option value="all">{isRtl ? "الطلبات: الكل" : "Orders: All"}</option>
              <option value="yes">{isRtl ? "لديه طلبات" : "Has orders"}</option>
              <option value="no">{isRtl ? "بدون طلبات" : "No orders"}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={consent}
              onChange={(e) => {
                setConsent(e.target.value);
                setAllMatchingSelected(false);
                syncUrl({ consent: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm bg-white"
            >
              <option value="all">{isRtl ? "الموافقة: الكل" : "Consent: All"}</option>
              <option value="yes">{isRtl ? "موافق (نعم)" : "Consented (Yes)"}</option>
              <option value="no">{isRtl ? "غير موافق (لا)" : "No consent"}</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={fromDate}
              onChange={(e) => {
                setFromDate(e.target.value);
                syncUrl({ from: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={toDate}
              onChange={(e) => {
                setToDate(e.target.value);
                syncUrl({ to: e.target.value, page: 1 });
              }}
              className="w-full h-10 px-3 border border-[#E8E8E8] rounded-[10px] text-sm"
            />
          </div>
        </div>

        {/* Selection Bar + Select all N matching filter */}
        {selectedCount > 0 && (
          <div className="pt-3 border-t border-[#E8E8E8] flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold text-[#111111]">
                {isRtl ? `تم تحديد ${selectedCount} مستخدم` : `${selectedCount} selected`}
              </span>
              {!allMatchingSelected &&
                selectedIds.length === users.length &&
                pagination.totalCount > users.length && (
                  <button
                    type="button"
                    onClick={() => setAllMatchingSelected(true)}
                    className="font-bold text-[#ED1C24] hover:underline"
                  >
                    {isRtl
                      ? `تحديد جميع الـ ${pagination.totalCount} المطابقين للفلتر`
                      : `Select all ${pagination.totalCount} matching this filter`}
                  </button>
                )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleSendEmailComposer}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 bg-[#ED1C24] text-white rounded-[8px] text-xs font-semibold"
              >
                <Mail size={14} strokeWidth={1.75} />
                <span>{isRtl ? "إرسال إيميل" : "Send Email"}</span>
              </button>
              <button
                type="button"
                onClick={handleCopyEmails}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8E8E8] bg-white rounded-[8px] text-xs font-semibold"
              >
                <Copy size={14} strokeWidth={1.75} />
                <span>{isRtl ? "نسخ الإيميلات" : "Copy Emails"}</span>
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 border border-[#E8E8E8] bg-white rounded-[8px] text-xs font-semibold"
              >
                <Download size={14} strokeWidth={1.75} />
                <span>{t.common.exportCsv}</span>
              </button>
            </div>
          </div>
        )}
      </AdminCard>

      {loading ? (
        <TableSkeleton rows={6} cols={8} />
      ) : error ? (
        <ErrorState
          message={error}
          retryLabel={t.common.retry}
          onRetry={() => fetchUsers(pagination.page)}
        />
      ) : users.length === 0 ? (
        <EmptyState
          icon={<Users size={20} strokeWidth={1.75} />}
          title={t.common.noData}
        />
      ) : (
        <>
          <AdminCard noPadding className="hidden lg:block overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-start border-collapse text-[13px]">
                <thead>
                  <tr className="bg-[#FAFAFA] border-b border-[#E8E8E8] text-[11px] font-bold uppercase text-[#6B6B6B]">
                    <th className="px-4 py-3 w-10">
                      <input
                        type="checkbox"
                        checked={users.length > 0 && selectedIds.length === users.length}
                        onChange={toggleAllOnPage}
                        aria-label="Select all on page"
                      />
                    </th>
                    <th className="px-4 py-3 text-start">
                      <button
                        type="button"
                        onClick={() => toggleSort("fullName")}
                        className="inline-flex items-center gap-1 font-bold uppercase"
                      >
                        <span>{isRtl ? "المستخدم" : "User"}</span>
                        <ArrowUpDown size={12} strokeWidth={1.75} />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-start">{isRtl ? "الهاتف" : "Phone"}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "الطلبات" : "Orders"}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "إجمالي الإنفاق" : "Total Spend"}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "المحفظة" : "Wallet"}</th>
                    <th className="px-4 py-3 text-start">{isRtl ? "الموافقة" : "Consent"}</th>
                    <th className="px-4 py-3 text-start">
                      <button
                        type="button"
                        onClick={() => toggleSort("createdAt")}
                        className="inline-flex items-center gap-1 font-bold uppercase"
                      >
                        <span>{isRtl ? "تاريخ التسجيل" : "Signed Up"}</span>
                        <ArrowUpDown size={12} strokeWidth={1.75} />
                      </button>
                    </th>
                    <th className="px-4 py-3 text-end">{t.common.actions}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E8E8E8]">
                  {users.map((u) => (
                    <tr key={u.id} className="hover:bg-[#FAFAFA]">
                      <td className="px-4 py-3.5">
                        <input
                          type="checkbox"
                          checked={allMatchingSelected || selectedIds.includes(u.id)}
                          onChange={() => {
                            setAllMatchingSelected(false);
                            setSelectedIds((prev) =>
                              prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                            );
                          }}
                        />
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-[#111111]">{u.fullName}</span>
                          {u.role !== "CUSTOMER" && (
                            <StatusChip label={u.role} tone="lowStock" />
                          )}
                        </div>
                        <p className="text-xs text-[#6B6B6B]">{u.email}</p>
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#6B6B6B]" dir="ltr">
                        {u.phone || "—"}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-bold">
                        {formatNumberLatin(u.ordersCount, 0)}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums font-bold whitespace-nowrap">
                        {formatEgp(u.totalSpend, locale)}
                      </td>
                      <td className="px-4 py-3.5 tabular-nums text-xs">
                        {u.walletBalance !== null ? formatEgp(u.walletBalance, locale) : "—"}
                      </td>
                      <td className="px-4 py-3.5 whitespace-nowrap">
                        <StatusChip
                          label={u.marketingConsent ? (isRtl ? "نعم" : "YES") : isRtl ? "لا" : "NO"}
                          tone={u.marketingConsent ? "active" : "inactive"}
                        />
                      </td>
                      <td className="px-4 py-3.5 text-xs text-[#6B6B6B] whitespace-nowrap">
                        {formatCairoDate(u.createdAt, locale)}
                      </td>
                      <td className="px-4 py-3.5 text-end">
                        <button
                          type="button"
                          onClick={() => openDrawer(u.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[8px] border border-[#E8E8E8] bg-white hover:bg-[#FAFAFA] text-xs font-semibold"
                        >
                          <Eye size={14} strokeWidth={1.75} />
                          <span>{t.common.viewDetails}</span>
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </AdminCard>

          {/* Mobile Stacked Cards */}
          <div className="lg:hidden space-y-3">
            {users.map((u) => (
              <AdminCard key={u.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      className="mt-1"
                      checked={allMatchingSelected || selectedIds.includes(u.id)}
                      onChange={() => {
                        setAllMatchingSelected(false);
                        setSelectedIds((prev) =>
                          prev.includes(u.id) ? prev.filter((x) => x !== u.id) : [...prev, u.id]
                        );
                      }}
                    />
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-[#111111] truncate">{u.fullName}</p>
                      <p className="text-xs text-[#6B6B6B] truncate">{u.email}</p>
                    </div>
                  </div>
                  <StatusChip
                    label={u.marketingConsent ? (isRtl ? "موافق" : "YES") : isRtl ? "لا" : "NO"}
                    tone={u.marketingConsent ? "active" : "inactive"}
                  />
                </div>
                <div className="flex items-center justify-between pt-2 border-t border-[#E8E8E8] text-xs">
                  <span className="tabular-nums font-semibold">
                    {formatNumberLatin(u.ordersCount, 0)} orders · {formatEgp(u.totalSpend, locale)}
                  </span>
                  <button
                    type="button"
                    onClick={() => openDrawer(u.id)}
                    className="px-3 py-1.5 rounded-[8px] border border-[#E8E8E8] text-xs font-semibold min-h-[38px]"
                  >
                    {t.common.viewDetails}
                  </button>
                </div>
              </AdminCard>
            ))}
          </div>

          {pagination.totalPages > 1 && (
            <div className="flex items-center justify-between">
              <span className="text-xs text-[#6B6B6B]">
                {t.common.pageOf
                  .replace("{page}", String(pagination.page))
                  .replace("{total}", String(pagination.totalPages))}
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.page <= 1}
                  onClick={() => syncUrl({ page: pagination.page - 1 })}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40"
                >
                  {t.common.previous}
                </button>
                <button
                  type="button"
                  disabled={pagination.page >= pagination.totalPages}
                  onClick={() => syncUrl({ page: pagination.page + 1 })}
                  className="px-3.5 py-2 rounded-[10px] border border-[#E8E8E8] bg-white text-xs font-semibold disabled:opacity-40"
                >
                  {t.common.next}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* User Detail Drawer */}
      {(drawerUser || loadingDrawer) && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => setDrawerUser(null)}>
          <div
            onClick={(e) => e.stopPropagation()}
            className="bg-white w-full max-w-2xl h-full overflow-y-auto p-6 space-y-5 border-s border-[#E8E8E8]"
          >
            <div className="flex items-center justify-between border-b border-[#E8E8E8] pb-3.5">
              <div>
                <h3 className="text-lg font-extrabold text-[#111111]">
                  {drawerUser?.fullName || "..."}
                </h3>
                <p className="text-xs text-[#6B6B6B]">{drawerUser?.email}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrawerUser(null)}
                className="w-9 h-9 rounded-[10px] flex items-center justify-center text-[#6B6B6B]"
              >
                <X size={18} strokeWidth={1.75} />
              </button>
            </div>

            {drawerUser && (
              <>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setDrawerTab("profile")}
                    className={`px-3.5 py-2 rounded-[8px] text-xs font-bold ${
                      drawerTab === "profile"
                        ? "bg-[#ED1C24] text-white"
                        : "border border-[#E8E8E8] bg-white"
                    }`}
                  >
                    {isRtl ? "الملف والطلبات" : "Profile & Activity"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDrawerTab("history")}
                    className={`px-3.5 py-2 rounded-[8px] text-xs font-bold ${
                      drawerTab === "history"
                        ? "bg-[#ED1C24] text-white"
                        : "border border-[#E8E8E8] bg-white"
                    }`}
                  >
                    {isRtl ? "سجل التدقيق" : "Audit History"}
                  </button>
                </div>

                {drawerTab === "history" ? (
                  <EntityHistoryPanel entityType="USER" entityId={drawerUser.id} />
                ) : (
                  <div className="space-y-5 text-xs">
                    {/* Consent & Role Controls */}
                    <div className="bg-[#FAFAFA] border border-[#E8E8E8] rounded-xl p-4 space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <p className="font-bold text-[#111111]">
                            {isRtl ? "الموافقة التسويقية" : "Marketing Consent"}
                          </p>
                          <p className="text-[#6B6B6B]">
                            {drawerUser.consentUpdatedAt
                              ? formatCairoDateTime(drawerUser.consentUpdatedAt, locale)
                              : "—"}
                          </p>
                        </div>
                        {canEditConsent && (
                          <button
                            type="button"
                            onClick={() => handleToggleConsent(drawerUser)}
                            className={`px-3.5 py-2 rounded-[8px] text-xs font-semibold border ${
                              drawerUser.marketingConsent
                                ? "border-[#ED1C24] text-[#ED1C24] bg-white"
                                : "bg-[#ED1C24] text-white border-[#ED1C24]"
                            }`}
                          >
                            {drawerUser.marketingConsent
                              ? isRtl
                                ? "إلغاء الاشتراك"
                                : "Revoke Consent"
                              : isRtl
                              ? "تفعيل الموافقة"
                              : "Grant Consent"}
                          </button>
                        )}
                      </div>

                      {canEditRoles && (
                        <div className="pt-3 border-t border-[#E8E8E8] flex items-center justify-between gap-2">
                          <span className="font-bold text-[#111111]">
                            {isRtl ? "صلاحية الحساب (Owner)" : "Account Role"}
                          </span>
                          <select
                            value={drawerUser.role}
                            onChange={(e) => handleRoleUpdate(drawerUser, e.target.value)}
                            className="px-3 py-1.5 border border-[#E8E8E8] rounded-[8px] bg-white font-semibold"
                          >
                            {["CUSTOMER", "ANALYST", "SUPPORT", "MANAGER", "OWNER", "ADMIN"].map(
                              (r) => (
                                <option key={r} value={r}>
                                  {r}
                                </option>
                              )
                            )}
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Consent History */}
                    {Array.isArray(drawerUser.consentHistory) &&
                      drawerUser.consentHistory.length > 0 && (
                        <div className="space-y-1.5">
                          <p className="font-bold uppercase text-[#6B6B6B]">
                            {isRtl ? "سجل الموافقة" : "Consent History"}
                          </p>
                          <div className="border border-[#E8E8E8] rounded-xl divide-y divide-[#E8E8E8]">
                            {drawerUser.consentHistory.map((h, i) => (
                              <div key={i} className="px-3 py-2 flex justify-between">
                                <span>
                                  {h.consent ? "Opted In" : "Unsubscribed"} · {h.source}
                                </span>
                                <span dir="ltr" className="text-[#6B6B6B]">
                                  {formatCairoDateTime(h.changedAt, locale)}
                                </span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}

                    {/* Orders */}
                    <div className="space-y-1.5">
                      <p className="font-bold uppercase text-[#6B6B6B]">
                        {isRtl ? "الطلبات" : "Orders"} ({drawerUser.orders.length})
                      </p>
                      <div className="border border-[#E8E8E8] rounded-xl divide-y divide-[#E8E8E8]">
                        {drawerUser.orders.length === 0 ? (
                          <p className="p-3 text-[#6B6B6B]">No orders placed.</p>
                        ) : (
                          drawerUser.orders.map((o) => (
                            <div key={o.id} className="px-3 py-2.5 flex justify-between items-center">
                              <div>
                                <span className="font-bold">#{o.orderNumber}</span>
                                <span className="text-[#6B6B6B] ms-2">
                                  {formatCairoDate(o.createdAt, locale)}
                                </span>
                              </div>
                              <div className="flex items-center gap-2">
                                <StatusChip label={o.status} tone={resolveOrderTone(o.status)} />
                                <span dir="ltr" className="font-bold tabular-nums">
                                  {formatEgp(o.total, locale)}
                                </span>
                              </div>
                            </div>
                          ))
                        )}
                      </div>
                    </div>

                    {/* Wallet */}
                    <div className="space-y-1.5">
                      <p className="font-bold uppercase text-[#6B6B6B]">
                        {isRtl ? "نشاط المحفظة" : "Wallet Activity"} ·{" "}
                        {drawerUser.walletBalance !== null
                          ? formatEgp(drawerUser.walletBalance, locale)
                          : "No wallet"}
                      </p>
                      {drawerUser.walletTransactions.length > 0 && (
                        <div className="border border-[#E8E8E8] rounded-xl divide-y divide-[#E8E8E8]">
                          {drawerUser.walletTransactions.map((tx) => (
                            <div key={tx.id} className="px-3 py-2 flex justify-between">
                              <span>
                                {tx.direction} ({tx.type})
                              </span>
                              <span dir="ltr" className="font-bold tabular-nums">
                                {formatEgp(tx.amount, locale)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {/* Emails Received */}
                    <div className="space-y-1.5">
                      <p className="font-bold uppercase text-[#6B6B6B]">
                        {isRtl ? "الرسائل المستلمة" : "Emails Received"} ({drawerUser.sentEmails.length})
                      </p>
                      <div className="border border-[#E8E8E8] rounded-xl divide-y divide-[#E8E8E8]">
                        {drawerUser.sentEmails.length === 0 ? (
                          <p className="p-3 text-[#6B6B6B]">No emails sent to this user.</p>
                        ) : (
                          drawerUser.sentEmails.map((em) => (
                            <div key={em.id} className="px-3 py-2 flex justify-between items-center">
                              <div>
                                <p className="font-semibold text-[#111111]">
                                  {em.subject || em.template.name}
                                </p>
                                <p className="text-[11px] text-[#6B6B6B]">
                                  {formatCairoDateTime(em.createdAt, locale)}
                                </p>
                              </div>
                              <StatusChip label={em.status} tone={resolveOrderTone(em.status)} />
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminUsersPage() {
  return (
    <Suspense fallback={<TableSkeleton rows={6} cols={8} />}>
      <AdminUsersInner />
    </Suspense>
  );
}
