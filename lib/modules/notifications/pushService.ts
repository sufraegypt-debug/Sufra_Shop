import webpush from "web-push";
import { prisma } from "@/lib/db/prisma";
import { NotificationStatus } from "@prisma/client";

// Global fallback VAPID keys generated for local dev if env vars are missing
let fallbackVapidKeys: { publicKey: string; privateKey: string } | null = null;

function getVapidKeys() {
  const publicKey = process.env.VAPID_PUBLIC_KEY;
  const privateKey = process.env.VAPID_PRIVATE_KEY;

  if (publicKey && privateKey && publicKey !== "your_vapid_public_key") {
    return { publicKey, privateKey };
  }

  if (!fallbackVapidKeys) {
    try {
      fallbackVapidKeys = webpush.generateVAPIDKeys();
    } catch (e) {
      console.error("Failed to generate VAPID keys:", e);
      fallbackVapidKeys = {
        publicKey: "BC8_fallback_vapid_public_key_for_testing_only",
        privateKey: "fallback_vapid_private_key_for_testing_only",
      };
    }
  }

  return fallbackVapidKeys;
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
  userId: string,
  subscription: { endpoint: string; keys: { p256dh: string; auth: string } }
) {
  const { endpoint, keys } = subscription;
  if (!endpoint || !keys || !keys.p256dh || !keys.auth) {
    throw new Error("INVALID_SUBSCRIPTION_OBJECT");
  }

  return await prisma.pushSubscription.upsert({
    where: { endpoint },
    create: {
      userId,
      endpoint,
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
    update: {
      userId,
      p256dh: keys.p256dh,
      auth: keys.auth,
    },
  });
}

export async function removePushSubscription(userId: string, endpoint?: string) {
  if (endpoint) {
    await prisma.pushSubscription.deleteMany({
      where: { userId, endpoint },
    });
  } else {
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
  data?: any;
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
    } catch (error: any) {
      failedCount++;
      // If subscription expired or invalid (404/410), clean it up from DB
      if (error.statusCode === 404 || error.statusCode === 410) {
        await prisma.pushSubscription.delete({ where: { id: sub.id } }).catch(() => {});
      }
    }
  }

  return { success: sentCount > 0, sentCount, failedCount };
}

// Ensure default transactional system templates exist in DB
export async function ensureDefaultNotificationTemplates() {
  const defaultTemplates = [
    {
      key: "ORDER_CONFIRMED",
      title: "Order Confirmed! 🍲",
      body: "Your Sufra order #{{orderNumber}} has been placed and is being prepared.",
      isSystem: true,
    },
    {
      key: "E_WALLET_APPROVED",
      title: "Payment Approved! ✅",
      body: "Your e-wallet transfer for order #{{orderNumber}} was verified and approved.",
      isSystem: true,
    },
    {
      key: "E_WALLET_REJECTED",
      title: "Payment Verification Update ⚠️",
      body: "Your e-wallet proof for order #{{orderNumber}} was rejected: {{reason}}",
      isSystem: true,
    },
    {
      key: "ORDER_OUT_FOR_DELIVERY",
      title: "Out for Delivery! 🚚",
      body: "Your Sufra meal kit #{{orderNumber}} is on its way to your kitchen.",
      isSystem: true,
    },
  ];

  for (const tpl of defaultTemplates) {
    await prisma.notificationTemplate.upsert({
      where: { key: tpl.key },
      create: tpl,
      update: { title: tpl.title, isSystem: true },
    });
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

  if (template.isSystem) {
    throw new Error("SYSTEM_TEMPLATE_NOT_ALLOWED");
  }

  // Target audience resolution (reusing Phase 8 logic pattern)
  const targetUserIds = new Set<string>();

  if (audience.type === "SPECIFIC_USERS") {
    const userIds: string[] = Array.isArray(audience.userIds) ? audience.userIds : [];
    userIds.forEach((id) => targetUserIds.add(id));
  } else if (audience.type === "SEGMENT") {
    const filters = audience.filters || {};
    const whereClause: any = { isActive: true };

    if (filters.isNewsletterSubscriber !== undefined) {
      whereClause.isSubscribedToNewsletter = filters.isNewsletterSubscriber;
    }
    if (filters.hasOrdered) {
      whereClause.orders = { some: {} };
    }
    if (filters.role) {
      whereClause.role = filters.role;
    }

    const users = await prisma.user.findMany({
      where: whereClause,
      select: { id: true },
    });
    users.forEach((u) => targetUserIds.add(u.id));
  } else if (audience.type === "ALL_ACTIVE_USERS") {
    const users = await prisma.user.findMany({
      where: { isActive: true },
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

  const isScheduled = !!scheduledAt && new Date(scheduledAt) > new Date();
  const scheduledDate = isScheduled ? new Date(scheduledAt!) : null;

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
