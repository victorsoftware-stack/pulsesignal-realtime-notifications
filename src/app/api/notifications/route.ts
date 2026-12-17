import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  notifications,
  notificationDeliveries,
  channels,
  apiKeys,
} from "@/db/schema";
import { eq, desc, and, ne, isNull, count } from "drizzle-orm";
import { getSessionUser, isAuthorizedRole } from "@/lib/auth/session";
import { sendNotificationSchema } from "@/lib/validation/schemas";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { hashApiKey } from "@/lib/security/crypto";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(req.url);
  const statusFilter = searchParams.get("status"); // delivered | read | archived | all
  const categoryFilter = searchParams.get("category");
  const priorityFilter = searchParams.get("priority");
  const limitParam = Math.min(Number(searchParams.get("limit") || "50"), 100);

  const conditions = [eq(notificationDeliveries.recipientId, user.id)];

  if (statusFilter === "unread") {
    conditions.push(eq(notificationDeliveries.status, "delivered"));
  } else if (statusFilter === "read") {
    conditions.push(eq(notificationDeliveries.status, "read"));
  } else if (statusFilter === "archived") {
    conditions.push(eq(notificationDeliveries.status, "archived"));
  } else {
    conditions.push(ne(notificationDeliveries.status, "archived"));
  }

  if (categoryFilter && categoryFilter !== "all") {
    conditions.push(
      eq(
        notifications.category,
        categoryFilter as "info" | "success" | "warning" | "critical" | "system"
      )
    );
  }

  if (priorityFilter && priorityFilter !== "all") {
    conditions.push(
      eq(
        notifications.priority,
        priorityFilter as "low" | "normal" | "high" | "urgent"
      )
    );
  }

  const rows = await db
    .select({
      deliveryId: notificationDeliveries.id,
      deliveryStatus: notificationDeliveries.status,
      deliveredAt: notificationDeliveries.deliveredAt,
      readAt: notificationDeliveries.readAt,
      archivedAt: notificationDeliveries.archivedAt,
      createdAt: notificationDeliveries.createdAt,
      notificationId: notifications.id,
      category: notifications.category,
      priority: notifications.priority,
      targetType: notifications.targetType,
      title: notifications.title,
      body: notifications.body,
      ctaLabel: notifications.ctaLabel,
      ctaUrl: notifications.ctaUrl,
      channelSlug: channels.slug,
      channelNameEs: channels.nameEs,
      channelNameEn: channels.nameEn,
      channelColor: channels.color,
    })
    .from(notificationDeliveries)
    .innerJoin(
      notifications,
      eq(notificationDeliveries.notificationId, notifications.id)
    )
    .leftJoin(channels, eq(notifications.channelId, channels.id))
    .where(and(...conditions))
    .orderBy(desc(notificationDeliveries.createdAt))
    .limit(limitParam);

  const [{ unread }] = await db
    .select({ unread: count() })
    .from(notificationDeliveries)
    .where(
      and(
        eq(notificationDeliveries.recipientId, user.id),
        eq(notificationDeliveries.status, "delivered")
      )
    );

  return NextResponse.json({
    items: rows,
    unreadCount: Number(unread),
  });
}

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`send:${ip}`, 60, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Rate limit exceeded for notification dispatch" },
      { status: 429 }
    );
  }

  let senderId: string | null = null;
  let authorized = false;

  // Check Bearer API key first
  const authHeader = req.headers.get("authorization");
  if (authHeader?.startsWith("Bearer ps_live_")) {
    const rawKey = authHeader.slice(7).trim();
    const keyHash = hashApiKey(rawKey);
    const [keyRow] = await db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.keyHash, keyHash), isNull(apiKeys.revokedAt)))
      .limit(1);

    if (keyRow && keyRow.scopes.includes("notifications:write")) {
      senderId = keyRow.userId;
      authorized = true;
      await db
        .update(apiKeys)
        .set({ lastUsedAt: new Date() })
        .where(eq(apiKeys.id, keyRow.id));
    }
  } else {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (!isAuthorizedRole(user.role, ["admin", "operator", "developer"])) {
      return NextResponse.json(
        { error: "Forbidden: insufficient role permissions" },
        { status: 403 }
      );
    }
    senderId = user.id;
    authorized = true;
  }

  if (!authorized) {
    return NextResponse.json({ error: "Invalid API key" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = sendNotificationSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const result = await dispatchNotification({
    ...parsed.data,
    senderId,
    ipAddress: ip,
  });

  return NextResponse.json(result, {
    status: result.deduplicated ? 200 : 201,
  });
}
