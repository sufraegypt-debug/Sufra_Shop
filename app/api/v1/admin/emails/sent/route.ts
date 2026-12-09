import { NextResponse } from "next/server";
import { requireAdminAccess } from "@/lib/middleware/authGuard";
import { prisma } from "@/lib/db/prisma";
import type { EmailStatus, Prisma } from "@prisma/client";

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
    const page = Math.max(1, parseInt(searchParams.get("page") || "1", 10));
    const limit = Math.max(1, Math.min(100, parseInt(searchParams.get("limit") || "25", 10)));
    const skip = (page - 1) * limit;
    const status = searchParams.get("status") as EmailStatus | null;
    const search = (searchParams.get("search") || "").trim();
    const exportFormat = searchParams.get("export");

    const where: Prisma.SentEmailWhereInput = {};
    if (status) where.status = status;
    if (search) {
      where.OR = [
        { recipientEmail: { contains: search, mode: "insensitive" } },
        { subject: { contains: search, mode: "insensitive" } },
        { template: { name: { contains: search, mode: "insensitive" } } },
      ];
    }

    const [totalCount, logs] = await Promise.all([
      prisma.sentEmail.count({ where }),
      prisma.sentEmail.findMany({
        where,
        skip: exportFormat === "csv" ? 0 : skip,
        take: exportFormat === "csv" ? 5000 : limit,
        orderBy: { createdAt: "desc" },
        include: {
          template: { select: { key: true, name: true, subject: true, isSystem: true } },
          recipientUser: { select: { fullName: true, email: true } },
          adminUser: { select: { fullName: true, email: true } },
        },
      }),
    ]);

    if (exportFormat === "csv") {
      const headers = [
        "ID",
        "Recipient Email",
        "Recipient Name",
        "Template",
        "Subject",
        "From Address",
        "Audience Source",
        "Status",
        "Error",
        "Admin Triggered By",
        "Sent At",
      ];
      const rows = logs.map((l) => [
        l.id,
        l.recipientEmail,
        l.recipientUser?.fullName || "",
        l.template.name,
        l.subject || l.template.subject,
        l.fromAddress || "",
        l.audienceSource || "",
        l.status,
        l.error || "",
        l.adminUser?.fullName || "System",
        (l.sentAt || l.createdAt).toISOString(),
      ]);
      const csv =
        headers.map(escapeCsv).join(",") +
        "\n" +
        rows.map((r) => r.map(escapeCsv).join(",")).join("\n");

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": 'attachment; filename="sufra-email-delivery-log.csv"',
        },
      });
    }

    return NextResponse.json({
      success: true,
      data: logs.map((l) => ({
        id: l.id,
        recipientEmail: l.recipientEmail,
        recipientUser: l.recipientUser,
        template: l.template,
        subject: l.subject || l.template.subject,
        fromAddress: l.fromAddress,
        audienceSource: l.audienceSource || (l.template.isSystem ? "TRANSACTIONAL" : "CAMPAIGN"),
        locale: l.locale,
        status: l.status,
        error: l.error,
        retryCount: l.retryCount,
        providerMessageId: l.providerMessageId,
        adminTriggeredBy: l.adminUser?.fullName || "System",
        sentAt: l.sentAt,
        createdAt: l.createdAt,
      })),
      pagination: {
        page,
        limit,
        totalCount,
        totalPages: Math.max(1, Math.ceil(totalCount / limit)),
      },
    });
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to fetch sent logs.";
    return NextResponse.json(
      { success: false, error: "INTERNAL_ERROR", message },
      { status: 500 }
    );
  }
}
