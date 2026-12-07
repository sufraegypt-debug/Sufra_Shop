import { prisma } from "@/lib/db/prisma";
import type { Prisma, Role } from "@prisma/client";
import { logAdminAudit } from "@/lib/modules/admin/auditService";

export interface AdminUsersFilter {
  page?: number;
  limit?: number;
  search?: string;
  hasOrders?: "all" | "yes" | "no";
  consent?: "all" | "yes" | "no";
  from?: string;
  to?: string;
  sortBy?: "createdAt" | "fullName" | "email";
  sortDir?: "asc" | "desc";
  idsOnly?: boolean;
  selectedIds?: string[];
}

export function buildUsersWhereClause(filter: AdminUsersFilter): Prisma.UserWhereInput {
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
  };

  if (filter.selectedIds && filter.selectedIds.length > 0) {
    where.id = { in: filter.selectedIds };
    return where;
  }

  if (filter.search && filter.search.trim()) {
    const q = filter.search.trim();
    where.OR = [
      { fullName: { contains: q, mode: "insensitive" } },
      { email: { contains: q, mode: "insensitive" } },
      { phone: { contains: q, mode: "insensitive" } },
    ];
  }

  if (filter.hasOrders === "yes") {
    where.orders = { some: {} };
  } else if (filter.hasOrders === "no") {
    where.orders = { none: {} };
  }

  if (filter.consent === "yes") {
    where.OR = [
      ...(where.OR ? [{ AND: [{ OR: where.OR }] }] : []),
    ];
    where.AND = [
      ...(Array.isArray(where.AND) ? where.AND : []),
      { OR: [{ marketingConsent: true }, { isSubscribedToNewsletter: true }] },
    ];
  } else if (filter.consent === "no") {
    where.marketingConsent = false;
    where.isSubscribedToNewsletter = false;
  }

  if (filter.from || filter.to) {
    where.createdAt = {};
    if (filter.from) where.createdAt.gte = new Date(filter.from);
    if (filter.to) {
      const end = new Date(filter.to);
      end.setHours(23, 59, 59, 999);
      where.createdAt.lte = end;
    }
  }

  return where;
}

export async function listAdminUsers(filter: AdminUsersFilter = {}) {
  const page = Math.max(1, filter.page || 1);
  const limit = filter.idsOnly ? 5000 : Math.max(1, Math.min(50, filter.limit || 25));
  const skip = filter.idsOnly ? 0 : (page - 1) * limit;

  const where = buildUsersWhereClause(filter);

  const orderBy: Prisma.UserOrderByWithRelationInput =
    filter.sortBy === "fullName"
      ? { fullName: filter.sortDir || "asc" }
      : filter.sortBy === "email"
        ? { email: filter.sortDir || "asc" }
        : { createdAt: filter.sortDir || "desc" };

  const [totalCount, users] = await Promise.all([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      skip,
      take: limit,
      orderBy,
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        locale: true,
        marketingConsent: true,
        isSubscribedToNewsletter: true,
        consentUpdatedAt: true,
        isActive: true,
        createdAt: true,
        orders: {
          select: {
            id: true,
            total: true,
            status: true,
            createdAt: true,
          },
          orderBy: { createdAt: "desc" },
        },
        wallet: {
          select: {
            id: true,
            transactions: {
              where: { status: "COMPLETED" },
              select: { direction: true, amount: true },
            },
          },
        },
      },
    }),
  ]);

  const items = users.map((u) => {
    const validOrders = u.orders.filter((o) => o.status !== "CANCELLED");
    const totalSpend = validOrders.reduce((sum, o) => sum + Number(o.total || 0), 0);
    const lastOrderDate = u.orders[0]?.createdAt || null;

    let walletBalance: number | null = null;
    if (u.wallet) {
      walletBalance = u.wallet.transactions.reduce((bal, tx) => {
        const amt = Number(tx.amount || 0);
        return tx.direction === "CREDIT" ? bal + amt : bal - amt;
      }, 0);
    }

    return {
      id: u.id,
      fullName: u.fullName,
      email: u.email,
      phone: u.phone,
      role: u.role,
      locale: u.locale === "en" ? "en" : "ar",
      marketingConsent: u.marketingConsent || u.isSubscribedToNewsletter,
      consentUpdatedAt: u.consentUpdatedAt,
      isActive: u.isActive,
      createdAt: u.createdAt,
      ordersCount: u.orders.length,
      totalSpend,
      lastOrderDate,
      walletBalance,
    };
  });

  return {
    items,
    pagination: {
      page,
      limit,
      totalCount,
      totalPages: Math.max(1, Math.ceil(totalCount / limit)),
    },
  };
}

export async function getAdminUserDetail(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      role: true,
      locale: true,
      marketingConsent: true,
      isSubscribedToNewsletter: true,
      consentUpdatedAt: true,
      consentHistory: true,
      isActive: true,
      createdAt: true,
      orders: {
        orderBy: { createdAt: "desc" },
        take: 25,
        select: {
          id: true,
          orderNumber: true,
          status: true,
          paymentStatus: true,
          paymentMethod: true,
          total: true,
          createdAt: true,
        },
      },
      wallet: {
        include: {
          transactions: {
            orderBy: { createdAt: "desc" },
            take: 25,
          },
        },
      },
      sentEmails: {
        orderBy: { createdAt: "desc" },
        take: 25,
        include: {
          template: { select: { name: true, key: true } },
        },
      },
    },
  });

  if (!user) return null;

  let walletBalance: number | null = null;
  if (user.wallet) {
    walletBalance = user.wallet.transactions
      .filter((tx) => tx.status === "COMPLETED")
      .reduce(
        (acc, tx) =>
          tx.direction === "CREDIT" ? acc + Number(tx.amount) : acc - Number(tx.amount),
        0
      );
  }

  return {
    ...user,
    marketingConsent: user.marketingConsent || user.isSubscribedToNewsletter,
    walletBalance,
    orders: user.orders.map((o) => ({ ...o, total: Number(o.total) })),
    walletTransactions: (user.wallet?.transactions || []).map((tx) => ({
      ...tx,
      amount: Number(tx.amount),
    })),
  };
}

export async function updateUserConsentAdmin(params: {
  userId: string;
  marketingConsent: boolean;
  actor: { userId: string; fullName: string; req?: Request };
}) {
  const existing = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!existing) throw new Error("USER_NOT_FOUND");

  const prevConsent = existing.marketingConsent || existing.isSubscribedToNewsletter;
  const history = Array.isArray(existing.consentHistory) ? [...existing.consentHistory] : [];
  history.push({
    consent: params.marketingConsent,
    changedAt: new Date().toISOString(),
    source: `Admin (${params.actor.fullName})`,
  });

  const updated = await prisma.user.update({
    where: { id: params.userId },
    data: {
      marketingConsent: params.marketingConsent,
      isSubscribedToNewsletter: params.marketingConsent,
      consentUpdatedAt: new Date(),
      consentHistory: history as object[],
    },
  });

  await prisma.newsletterSubscriber.upsert({
    where: { email: existing.email.toLowerCase() },
    update: { isActive: params.marketingConsent },
    create: { email: existing.email.toLowerCase(), isActive: params.marketingConsent },
  });

  await logAdminAudit({
    adminUserId: params.actor.userId,
    adminName: params.actor.fullName,
    action: "USER_CONSENT_UPDATE",
    entityType: "USER",
    entityId: params.userId,
    beforeJson: { marketingConsent: prevConsent },
    afterJson: { marketingConsent: params.marketingConsent },
    req: params.actor.req,
  });

  return updated;
}

export async function updateUserRoleAdmin(params: {
  userId: string;
  role: Role;
  actor: { userId: string; fullName: string; req?: Request };
}) {
  const existing = await prisma.user.findUnique({ where: { id: params.userId } });
  if (!existing) throw new Error("USER_NOT_FOUND");

  const updated = await prisma.user.update({
    where: { id: params.userId },
    data: {
      role: params.role,
      sessionVersion: { increment: 1 },
    },
  });

  await logAdminAudit({
    adminUserId: params.actor.userId,
    adminName: params.actor.fullName,
    action: "USER_ROLE_CHANGE",
    entityType: "USER",
    entityId: params.userId,
    beforeJson: { role: existing.role },
    afterJson: { role: updated.role },
    req: params.actor.req,
  });

  return updated;
}
