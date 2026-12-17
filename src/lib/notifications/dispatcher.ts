import { db } from "@/db";
import {
  notifications,
  notificationDeliveries,
  users,
  channelSubscriptions,
  userPreferences,
  pushSubscriptions,
  webhooks,
  auditLogs,
  type Notification,
} from "@/db/schema";
import { eq, inArray, and } from "drizzle-orm";
import { sanitizeText, renderTemplateString } from "@/lib/security/sanitize";
import { isSuppressedByQuietHours } from "./quiet-hours";
import { signWebhookPayload } from "@/lib/security/crypto";
import { validateWebhookUrl } from "@/lib/security/url";
import * as webpush from "web-push";

export interface DispatchInput {
  idempotencyKey?: string;
  senderId?: string | null;
  targetType: "user" | "channel" | "broadcast";
  targetUserId?: string;
  channelId?: string;
  templateId?: string;
  category: "info" | "success" | "warning" | "critical" | "system";
  priority: "low" | "normal" | "high" | "urgent";
  title: string;
  body: string;
  ctaLabel?: string | null;
  ctaUrl?: string | null;
  variables?: Record<string, string | number | boolean>;
  scheduledFor?: string | null;
  ipAddress?: string;
}

export interface DispatchResult {
  notification: Notification;
  deduplicated: boolean;
  deliveredCount: number;
  suppressedCount: number;
}

function configureWebPush(): boolean {
  const pub = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
  const priv = process.env.VAPID_PRIVATE_KEY;
  const subject = process.env.VAPID_SUBJECT || "mailto:admin@pulsesignal.local";
  if (!pub || !priv) return false;
  webpush.setVapidDetails(subject, pub, priv);
  return true;
}

export async function dispatchNotification(
  input: DispatchInput
): Promise<DispatchResult> {
  // 1. Idempotency check
  if (input.idempotencyKey) {
    const [existing] = await db
      .select()
      .from(notifications)
      .where(eq(notifications.idempotencyKey, input.idempotencyKey))
      .limit(1);

    if (existing) {
      return {
        notification: existing,
        deduplicated: true,
        deliveredCount: 0,
        suppressedCount: 0,
      };
    }
  }

  const vars = input.variables ?? {};
  const cleanTitle = sanitizeText(renderTemplateString(input.title, vars));
  const cleanBody = sanitizeText(renderTemplateString(input.body, vars));
  const cleanCtaLabel = input.ctaLabel
    ? sanitizeText(renderTemplateString(input.ctaLabel, vars))
    : null;

  const scheduledDate = input.scheduledFor ? new Date(input.scheduledFor) : null;
  const isScheduledFuture =
    scheduledDate !== null && scheduledDate.getTime() > Date.now() + 5000;

  // 2. Insert notification event
  const [created] = await db
    .insert(notifications)
    .values({
      idempotencyKey: input.idempotencyKey ?? null,
      senderId: input.senderId ?? null,
      channelId: input.channelId ?? null,
      templateId: input.templateId ?? null,
      targetType: input.targetType,
      targetUserId: input.targetUserId ?? null,
      category: input.category,
      priority: input.priority,
      title: cleanTitle,
      body: cleanBody,
      ctaLabel: cleanCtaLabel,
      ctaUrl: input.ctaUrl ?? null,
      metadata: vars,
      scheduledFor: scheduledDate,
      status: isScheduledFuture ? "queued" : "sent",
    })
    .returning();

  if (isScheduledFuture) {
    await db.insert(auditLogs).values({
      actorId: input.senderId ?? null,
      action: "notification.scheduled",
      resourceType: "notification",
      resourceId: created.id,
      details: { targetType: input.targetType, scheduledFor: input.scheduledFor },
      ipAddress: input.ipAddress ?? null,
    });

    return {
      notification: created,
      deduplicated: false,
      deliveredCount: 0,
      suppressedCount: 0,
    };
  }

  const result = await fanOutNotification(created, input.senderId ?? null, input.ipAddress);
  return {
    notification: created,
    deduplicated: false,
    ...result,
  };
}

export async function fanOutNotification(
  notification: Notification,
  actorId: string | null,
  ipAddress?: string
): Promise<{ deliveredCount: number; suppressedCount: number }> {
  // Resolve recipient IDs
  let recipientIds: string[] = [];

  if (notification.targetType === "user" && notification.targetUserId) {
    recipientIds = [notification.targetUserId];
  } else if (notification.targetType === "channel" && notification.channelId) {
    const subs = await db
      .select({ userId: channelSubscriptions.userId })
      .from(channelSubscriptions)
      .where(eq(channelSubscriptions.channelId, notification.channelId));
    recipientIds = subs.map((s) => s.userId);
  } else if (notification.targetType === "broadcast") {
    const allUsers = await db.select({ id: users.id }).from(users);
    recipientIds = allUsers.map((u) => u.id);
  }

  recipientIds = Array.from(new Set(recipientIds));
  if (recipientIds.length === 0) {
    return { deliveredCount: 0, suppressedCount: 0 };
  }

  // Load preferences for recipients
  const prefsList = await db
    .select()
    .from(userPreferences)
    .where(inArray(userPreferences.userId, recipientIds));
  const prefsMap = new Map(prefsList.map((p) => [p.userId, p]));

  const inAppRecipientIds: string[] = [];
  const webPushRecipientIds: string[] = [];
  let suppressedCount = 0;
  const now = new Date();

  for (const uid of recipientIds) {
    const pref = prefsMap.get(uid);
    const catEnabled = pref?.categoryPrefs?.[notification.category] ?? true;

    if (!catEnabled) {
      suppressedCount++;
      continue;
    }

    if (
      pref &&
      isSuppressedByQuietHours(
        {
          quietHoursEnabled: pref.quietHoursEnabled,
          quietStart: pref.quietStart,
          quietEnd: pref.quietEnd,
          timezone: pref.timezone,
          criticalBypassQuiet: pref.criticalBypassQuiet,
        },
        notification.category,
        notification.priority,
        now
      )
    ) {
      suppressedCount++;
      continue;
    }

    const inAppEnabled = pref?.channelPrefs?.in_app ?? true;
    const pushEnabled = pref?.channelPrefs?.web_push ?? true;

    if (inAppEnabled) inAppRecipientIds.push(uid);
    if (pushEnabled) webPushRecipientIds.push(uid);
  }

  // Insert in-app deliveries
  if (inAppRecipientIds.length > 0) {
    await db.insert(notificationDeliveries).values(
      inAppRecipientIds.map((uid) => ({
        notificationId: notification.id,
        recipientId: uid,
        channel: "in_app" as const,
        status: "delivered" as const,
        deliveredAt: now,
      }))
    );
  }

  // Trigger Web Push (non-blocking best-effort)
  if (webPushRecipientIds.length > 0 && configureWebPush()) {
    const pushSubs = await db
      .select()
      .from(pushSubscriptions)
      .where(inArray(pushSubscriptions.userId, webPushRecipientIds));

    if (pushSubs.length > 0) {
      const payload = JSON.stringify({
        title: notification.title,
        body: notification.body,
        category: notification.category,
        priority: notification.priority,
        url: notification.ctaUrl || "/dashboard",
        notificationId: notification.id,
      });

      await Promise.allSettled(
        pushSubs.map(async (sub) => {
          try {
            await webpush.sendNotification(
              {
                endpoint: sub.endpoint,
                keys: { p256dh: sub.p256dh, auth: sub.auth },
              },
              payload
            );
          } catch (err: unknown) {
            const statusCode = (err as { statusCode?: number })?.statusCode;
            if (statusCode === 410 || statusCode === 404) {
              await db
                .delete(pushSubscriptions)
                .where(eq(pushSubscriptions.id, sub.id));
            }
          }
        })
      );
    }
  }

  // Trigger active outgoing webhooks (with SSRF guard + HMAC-SHA256)
  const activeWebhooks = await db
    .select()
    .from(webhooks)
    .where(and(eq(webhooks.isActive, true)));

  if (activeWebhooks.length > 0) {
    const bodyString = JSON.stringify({
      event: "notification.sent",
      id: notification.id,
      category: notification.category,
      priority: notification.priority,
      targetType: notification.targetType,
      title: notification.title,
      body: notification.body,
      deliveredCount: inAppRecipientIds.length,
      createdAt: notification.createdAt,
    });
    const ts = Math.floor(Date.now() / 1000).toString();

    await Promise.allSettled(
      activeWebhooks.map(async (wh) => {
        const urlCheck = validateWebhookUrl(wh.url);
        if (!urlCheck.valid) return;

        const signature = signWebhookPayload(wh.signingSecret, ts, bodyString);
        try {
          const res = await fetch(wh.url, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              "X-PulseSignal-Signature": signature,
              "X-PulseSignal-Event": "notification.sent",
            },
            body: bodyString,
            signal: AbortSignal.timeout(5000),
          });
          await db
            .update(webhooks)
            .set({ lastStatus: res.status, lastTriggeredAt: new Date() })
            .where(eq(webhooks.id, wh.id));
        } catch {
          await db
            .update(webhooks)
            .set({ lastStatus: 500, lastTriggeredAt: new Date() })
            .where(eq(webhooks.id, wh.id));
        }
      })
    );
  }

  // Audit log
  await db.insert(auditLogs).values({
    actorId,
    action: "notification.dispatched",
    resourceType: "notification",
    resourceId: notification.id,
    details: {
      targetType: notification.targetType,
      category: notification.category,
      priority: notification.priority,
      deliveredCount: inAppRecipientIds.length,
      suppressedCount,
    },
    ipAddress: ipAddress ?? null,
  });

  return {
    deliveredCount: inAppRecipientIds.length,
    suppressedCount,
  };
}
