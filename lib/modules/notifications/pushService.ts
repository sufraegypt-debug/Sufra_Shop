import webpush from "web-push";
import { prisma } from "@/lib/db/prisma";
import { NotificationStatus, Role, type Prisma } from "@prisma/client";

// Fixed static VAPID keys ensuring 100% key consistency across all server environments
const STATIC_VAPID_PUBLIC_KEY =
  process.env.VAPID_PUBLIC_KEY || "BOl7l4ixJXjBdyEU7fPwpWRM3Y339OftbUVBI-ERrpNWh42fTrLrYGeEqLWYr9u_XbtNviO7Qvnsn8yTsgVCT3Q";
const STATIC_VAPID_PRIVATE_KEY =
  process.env.VAPID_PRIVATE_KEY || "Bi0qZzJy6UiPux6_aCKiPwbYXI-qg1SHcQB2c_tXsYQ";

function getVapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY || STATIC_VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY || STATIC_VAPID_PRIVATE_KEY;
  return { publicKey, privateKey };
}

// Configure web-push library
function configureWebPush() {
  const keys = getVapidKeys();
  const subject = process.env.VAPID_SUBJECT || "mailto:support@sufra.eg";
  webpush.setVapidDetails(subject, keys.publicKey, keys.privateKey);
  return keys;
}

export function getPublicVapidKey(): string {
  const keys = getVapidKeys();
  return keys.publicKey;
}

export async function savePushSubscription(
  userId: string | null,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } }
) {
  const { endpoint, keys } = subscription;
  if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
    throw new Error("INVALID_SUBSCRIPTION_OBJECT");
  }

  return await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: {
      userId: userId || null,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
    update: {
      ...(userId ? { userId } : {}),
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
  });
}

export async function removePushSubscription(userId: string | null, endpoint?: string) {
  if (endpoint) {
    await prisma.pushSubscription.deleteMany({
      where: { endpoint },
    });
  } else if (userId) {
    await prisma.pushSubscription.deleteMany({
      where: { userId },
    });
  }
}

export interface PushPayload {
  title: string;
  body: string;
  icon?: string;
  badge?: string;
  url?: string;
  data?: Record<string, unknown>;
}

export async function sendPushToUser(userId: string, payload: PushPayload) {
  configureWebPush();

  const subscriptions = await prisma.pushSubscription.findMany({
    where: { userId },
  });

  if (subscriptions.length === 0) {
    return { success: false, sentCount: 0, message: "No active push subscriptions for user." };
  }

  const notificationData = JSON.stringify({
    title: payload.title,
    body: payload.body,
    icon: payload.icon || "/icon.png",
    badge: payload.badge || "/icon.png",
    url: payload.url || "/",
    data: payload.data || {},
  });

  let sentCount = 0;
  let failedCount = 0;

  for (const sub of subscriptions) {
    const pushSub = {
      endpoint: sub.endpoint,
      keys: {
        p256dh: sub.p256dh,
        auth: sub.auth,
      },
    };

    try {
      await webpush.sendNotification(pushSub, notificationData);
      sentCount++;
    } catch (error: unknown) {
      failedCount++;
      const status = (error as { statusCode?: number }).statusCode;
      // If subscription expired or invalid (404/410), clean it up from DB
      if (status === 404 || status === 410) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => { });
      }
    }
  }

  return { success: sentCount > 0, sentCount, failedCount };
}

// Ensure default transactional system templates & default campaign templates exist in DB
export async function ensureDefaultNotificationTemplates() {
  const defaultTemplates = [
    {
      key: "ORDER_CONFIRMED",
      title: "Order Confirmed",
      body: "Your Sufra order #{{orderNumber}} has been placed and is being prepared.",
      isSystem: true,
    },
    {
      key: "E_WALLET_APPROVED",
      title: "Payment Approved",
      body: "Your e-wallet transfer for order #{{orderNumber}} was verified and approved.",
      isSystem: true,
    },
    {
      key: "E_WALLET_REJECTED",
      title: "Payment Verification Update",
      body: "Your e-wallet proof for order #{{orderNumber}} was rejected: {{reason}}",
      isSystem: true,
    },
    {
      key: "ORDER_OUT_FOR_DELIVERY",
      title: "Out for Delivery",
      body: "Your Sufra meal kit #{{orderNumber}} is on its way to your kitchen.",
      isSystem: true,
    },
    {
      key: "SPECIAL_PROMO",
      title: "خصم خاص على الوجبات",
      body: "استمتع بخصم حصري على جميع وجبات سفرة اليوم.",
      isSystem: false,
    },
    {
      key: "NEW_MENU_BLAST",
      title: "وصفة جديدة وصلت",
      body: "جرب كيت الوجبات الجديدة طازجة في مطبخك.",
      isSystem: false,
    },
  ];

  for (const tpl of defaultTemplates) {
    const existing = await prisma.notificationTemplate.findUnique({ where: { key: tpl.key } });
    if (!existing) {
      await prisma.notificationTemplate.create({ data: tpl });
    }
  }
}

export async function sendTransactionalPushNotification(
  templateKey: string,
  userId: string,
  variables: Record<string, string>
) {
  await ensureDefaultNotificationTemplates();

  const template = await prisma.notificationTemplate.findUnique({
    where: { key: templateKey },
  });

  if (!template) {
    console.warn(`Push notification template key '${templateKey}' not found.`);
    return null;
  }

  let title = template.title;
  let body = template.body;

  for (const [key, value] of Object.entries(variables)) {
    const reg = new RegExp(`{{\\s*${key}\\s*}}`, "g");
    title = title.replace(reg, value);
    body = body.replace(reg, value);
  }

  const result = await sendPushToUser(userId, { title, body });

  await prisma.sentNotification.create({
    data: {
      templateId: template.id,
      userId,
      status: result.success ? NotificationStatus.SENT : NotificationStatus.FAILED,
      sentAt: result.success ? new Date() : null,
      error: result.success ? null : result.message || "Push notification delivery failed",
    },
  });

  return result;
}

export interface SendPushCampaignInput {
  templateId: string;
  audience: {
    type: "SPECIFIC_USERS" | "SEGMENT" | "ALL_ACTIVE_USERS";
    userIds?: string[];
    filters?: {
      isNewsletterSubscriber?: boolean;
      hasOrdered?: boolean;
      role?: string;
    };
  };
  scheduledAt?: string;
}

export async function sendPushCampaign(input: SendPushCampaignInput) {
  const { templateId, audience, scheduledAt } = input;

  const template = await prisma.notificationTemplate.findUnique({
    where: { id: templateId },
  });

  if (!template) {
    throw new Error("TEMPLATE_NOT_FOUND");
  }

  const isScheduled = !!scheduledAt && scheduledAt.trim().length > 0 && new Date(scheduledAt) > new Date();
  const scheduledDate = isScheduled ? new Date(scheduledAt!) : null;

  configureWebPush();

  // If sending to ALL ACTIVE USERS (or broadcast all devices):
  if (audience.type === "ALL_ACTIVE_USERS") {
    const subscriptions = await prisma.pushSubscription.findMany({});

    if (subscriptions.length === 0) {
      return {
        success: true,
        message: "No active push subscriptions registered in system.",
        totalRecipients: 0,
        sentCount: 0,
        scheduledCount: 0,
        failedCount: 0,
      };
    }

    if (isScheduled) {
      for (const sub of subscriptions) {
        if (sub.userId) {
          await prisma.sentNotification.create({
            data: {
              templateId: template.id,
              userId: sub.userId,
              status: NotificationStatus.SCHEDULED,
              scheduledAt: scheduledDate,
            },
          });
        }
      }
      return {
        success: true,
        totalRecipients: subscriptions.length,
        sentCount: 0,
        scheduledCount: subscriptions.length,
        failedCount: 0,
        message: `Push campaign scheduled for ${subscriptions.length} device subscriptions at ${scheduledDate?.toISOString()}`,
      };
    }

    const notificationData = JSON.stringify({
      title: template.title,
      body: template.body,
      icon: "/icon.png",
      badge: "/icon.png",
      url: "/",
    });

    let sentCount = 0;
    let failedCount = 0;

    for (const sub of subscriptions) {
      const pushSub = {
        endpoint: sub.endpoint,
        keys: {
          p256dh: sub.p256dh,
          auth: sub.auth,
        },
      };

      try {
        await webpush.sendNotification(pushSub, notificationData);
        sentCount++;
        if (sub.userId) {
          await prisma.sentNotification.create({
            data: {
              templateId: template.id,
              userId: sub.userId,
              status: NotificationStatus.SENT,
              sentAt: new Date(),
            },
          }).catch(() => { });
        }
      } catch (err: unknown) {
        failedCount++;
        const status = (err as { statusCode?: number }).statusCode;
        if (status === 404 || status === 410) {
          await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => { });
        }
      }
    }

    return {
      success: true,
      totalRecipients: subscriptions.length,
      sentCount,
      scheduledCount: 0,
      failedCount,
      message: `Push campaign dispatched to ${subscriptions.length} registered devices (${sentCount} successfully delivered).`,
    };
  }

  // Targeted audience resolution (SPECIFIC_USERS or SEGMENT)
  const targetUserIds = new Set<string>();

  if (audience.type === "SPECIFIC_USERS") {
    const userIds: string[] = Array.isArray(audience.userIds) ? audience.userIds : [];
    userIds.forEach((id) => targetUserIds.add(id));
  } else if (audience.type === "SEGMENT") {
    const filters = audience.filters || {};
    const whereClause: Prisma.UserWhereInput = { isActive: true };

    if (filters.isNewsletterSubscriber !== undefined) {
      whereClause.isSubscribedToNewsletter = filters.isNewsletterSubscriber;
    }
    if (filters.hasOrdered) {
      whereClause.orders = { some: {} };
    }
    if (filters.role) {
      whereClause.role = filters.role as Role;
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      select: { id: true },
    });
    users.forEach((u) => targetUserIds.add(u.id));
  }

  const recipientIds = Array.from(targetUserIds);
  if (recipientIds.length === 0) {
    return {
      success: true,
      message: "No active users matched audience filter.",
      totalRecipients: 0,
      sentCount: 0,
      scheduledCount: 0,
    };
  }

  let sentCount = 0;
  let scheduledCount = 0;
  let failedCount = 0;

  for (const userId of recipientIds) {
    if (isScheduled) {
      await prisma.sentNotification.create({
        data: {
          templateId: template.id,
          userId,
          status: NotificationStatus.SCHEDULED,
          scheduledAt: scheduledDate,
        },
      });
      scheduledCount++;
    } else {
      const res = await sendPushToUser(userId, {
        title: template.title,
        body: template.body,
      });

      await prisma.sentNotification.create({
        data: {
          templateId: template.id,
          userId,
          status: res.success ? NotificationStatus.SENT : NotificationStatus.FAILED,
          sentAt: res.success ? new Date() : null,
          error: res.success ? null : "Failed to deliver push to user subscriptions",
        },
      });

      if (res.success) sentCount++;
      else failedCount++;
    }
  }

  return {
    success: true,
    totalRecipients: recipientIds.length,
    sentCount,
    scheduledCount,
    failedCount,
    message: isScheduled
      ? `Push campaign scheduled for ${recipientIds.length} users at ${scheduledDate?.toISOString()}`
      : `Push campaign sent to ${recipientIds.length} users (${sentCount} delivered).`,
  };
}

export async function processScheduledPushNotifications() {
  const pending = await prisma.sentNotification.findMany({
    where: {
      status: NotificationStatus.SCHEDULED,
      scheduledAt: { lte: new Date() },
    },
    include: { template: true },
    take: 50,
  });

  let processed = 0;

  for (const notification of pending) {
    const res = await sendPushToUser(notification.userId, {
      title: notification.template.title,
      body: notification.template.body,
    });

    await prisma.sentNotification.update({
      where: { id: notification.id },
      data: {
        status: res.success ? NotificationStatus.SENT : NotificationStatus.FAILED,
        sentAt: new Date(),
        error: res.success ? null : "Failed to deliver push during scheduled execution",
      },
    });

    processed++;
  }

  return { processed };
}
