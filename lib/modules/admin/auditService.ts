import { prisma } from "@/lib/db/prisma";
import type { Prisma } from "@prisma/client";

export interface LogAuditInput {
  adminUserId?: string | null;
  adminName?: string | null;
  action: string;
  entityType: string;
  entityId: string;
  beforeJson?: unknown;
  afterJson?: unknown;
  req?: Request;
}

export function extractRequestMeta(req?: Request): { ip: string | null; userAgent: string | null } {
  if (!req) return { ip: null, userAgent: null };
  const forwarded = req.headers.get("x-forwarded-for");
  const realIp = req.headers.get("x-real-ip");
  const ip = forwarded ? forwarded.split(",")[0].trim() : realIp || null;
  const userAgent = req.headers.get("user-agent") || null;
  return { ip, userAgent };
}

function toJsonValue(val: unknown): Prisma.InputJsonValue | undefined {
  if (val === undefined) return undefined;
  return JSON.parse(JSON.stringify(val)) as Prisma.InputJsonValue;
}

export async function logAdminAudit(input: LogAuditInput) {
  const { ip, userAgent } = extractRequestMeta(input.req);
  let resolvedName = input.adminName || "System";

  if (!input.adminName && input.adminUserId) {
    const admin = await prisma.user.findUnique({
      where: { id: input.adminUserId },
      select: { fullName: true, email: true },
    });
    if (admin) {
      resolvedName = admin.fullName || admin.email;
    }
  }

  return prisma.adminAudit.create({
    data: {
      adminUserId: input.adminUserId || null,
      adminName: resolvedName,
      action: input.action,
      entityType: input.entityType,
      entityId: input.entityId,
      beforeJson: toJsonValue(input.beforeJson),
      afterJson: toJsonValue(input.afterJson),
      ip,
      userAgent,
    },
  });
}

export interface AuditFieldDiff {
  field: string;
  before: unknown;
  after: unknown;
}

export function computeFieldDiffs(
  beforeObj: Record<string, unknown> | null | undefined,
  afterObj: Record<string, unknown> | null | undefined
): AuditFieldDiff[] {
  const b = beforeObj || {};
  const a = afterObj || {};
  const keys = Array.from(new Set([...Object.keys(b), ...Object.keys(a)]));
  const diffs: AuditFieldDiff[] = [];

  for (const key of keys) {
    const beforeVal = b[key];
    const afterVal = a[key];
    if (JSON.stringify(beforeVal) !== JSON.stringify(afterVal)) {
      diffs.push({ field: key, before: beforeVal ?? null, after: afterVal ?? null });
    }
  }

  return diffs;
}

export interface GetAuditLogsOptions {
  page?: number;
  limit?: number;
  adminUserId?: string;
  entityType?: string;
  entityId?: string;
  action?: string;
  from?: string;
  to?: string;
}

export async function getAdminAuditLogs(options: GetAuditLogsOptions = {}) {
  const page = Math.max(1, options.page || 1);
  const limit = Math.max(1, Math.min(100, options.limit || 25));
  const skip = (page - 1) * limit;

  const where: Prisma.AdminAuditWhereInput = {};
  if (options.adminUserId) where.adminUserId = options.adminUserId;
  if (options.entityType) where.entityType = options.entityType;
  if (options.entityId) where.entityId = options.entityId;
  if (options.action) where.action = { contains: options.action, mode: "insensitive" };

  if (options.from || options.to) {
    where.createdAt = {};
    if (options.from) where.createdAt.gte = new Date(options.from);
    if (options.to) where.createdAt.lte = new Date(options.to);
  }

  const [totalCount, rows] = await Promise.all([
    prisma.adminAudit.count({ where }),
    prisma.adminAudit.findMany({
      where,
      skip,
      take: limit,
      orderBy: { createdAt: "desc" },
      include: {
        adminUser: { select: { id: true, fullName: true, email: true, role: true } },
      },
    }),
  ]);

  return {
    items: rows.map((r) => ({
      id: r.id,
      adminUserId: r.adminUserId,
      adminName: r.adminName,
      adminEmail: r.adminUser?.email || null,
      adminRole: r.adminUser?.role || null,
      action: r.action,
      entityType: r.entityType,
      entityId: r.entityId,
      beforeJson: r.beforeJson,
      afterJson: r.afterJson,
      diffs: computeFieldDiffs(
        (r.beforeJson as Record<string, unknown> | null) ?? null,
        (r.afterJson as Record<string, unknown> | null) ?? null
      ),
      ip: r.ip,
      userAgent: r.userAgent,
      createdAt: r.createdAt,
    })),
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
  };
}
