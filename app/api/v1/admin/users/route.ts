import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { listAdminUsers } from "@/lib/modules/admin/usersService";

export const dynamic = "force-dynamic";

function escapeCsv(val: unknown): string {
  const str = String(val ?? "");
  if (str.includes(",") || str.includes('"') || str.includes("\n")) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export async function GET(req: Request) {
  const adminUser = await requireAdminAccess(req, "read");
  if (adminUser instanceof NextResponse) return adminUser;

  try {
    const { searchParams } = new URL(req.url);
    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "25", 10);
    const search = searchParams.get("search") || undefined;
    const hasOrders = (searchParams.get("hasOrders") || "all") as "all" | "yes" | "no";
    const consent = (searchParams.get("consent") || "all") as "all" | "yes" | "no";
    const from = searchParams.get("from") || undefined;
    const to = searchParams.get("to") || undefined;
    const sortBy = (searchParams.get("sortBy") || "createdAt") as "createdAt" | "fullName" | "email";
    const sortDir = (searchParams.get("sortDir") || "desc") as "asc" | "desc";
    const exportFormat = searchParams.get("export");
    const idsParam = searchParams.get("ids");
    const selectedIds = idsParam ? idsParam.split(",").map((s) => s.trim()).filter(Boolean) : undefined;
    const idsOnly = searchParams.get("idsOnly") === "true" || exportFormat === "csv";

    const result = await listAdminUsers({
      page,
      limit,
      search,
      hasOrders,
      consent,
      from,
      to,
      sortBy,
      sortDir,
      idsOnly,
      selectedIds,
    });

    if (exportFormat === "csv") {
      const headers = [
        "ID",
        "Full Name",
        "Email",
        "Phone",
        "Signed Up At",
        "Orders Count",
        "Total Spend (EGP)",
        "Last Order Date",
        "Wallet Balance (EGP)",
        "Marketing Consent",
        "Consent Updated At",
        "Locale",
      ];
      const rows = result.items.map((u) => [
        u.id,
        u.fullName,
        u.email,
        u.phone || "",
        new Date(u.createdAt).toISOString(),
        u.ordersCount,
        u.totalSpend.toFixed(2),
        u.lastOrderDate ? new Date(u.lastOrderDate).toISOString() : "",
        u.walletBalance !== null ? u.walletBalance.toFixed(2) : "",
        u.marketingConsent ? "YES" : "NO",
        u.consentUpdatedAt ? new Date(u.consentUpdatedAt).toISOString() : "",
        u.locale,
      ]);

      const csv =
        headers.map(escapeCsv).join(",") +
        "\n" +
        rows.map((r) => r.map(escapeCsv).join(",")).join("\n");

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="sufra-users-export.csv"`,
        },
      });
    }

    if (searchParams.get("idsOnly") === "true") {
      return NextResponse.json({
        success: true,
        data: result.items.map((u) => ({
          id: u.id,
          fullName: u.fullName,
          email: u.email,
          locale: u.locale,
        })),
        totalCount: result.pagination.totalCount,
      });
    }

    return NextResponse.json({
      success: true,
      data: result.items,
      pagination: result.pagination,
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch users.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}

