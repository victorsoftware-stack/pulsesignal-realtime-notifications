import { NextRequest } from "next/server";
import { db } from "@/db";
import { notifications, notificationDeliveries, channels } from "@/db/schema";
import { eq, and, gt, asc } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return new Response("Unauthorized", { status: 401 });
  }

  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`sse:${user.id}:${ip}`, 30, 60_000);
  if (!rl.allowed) {
    return new Response("Too many stream connections", { status: 429 });
  }

  const { searchParams } = new URL(req.url);
  const sinceParam =
    searchParams.get("since") || req.headers.get("last-event-id");
  let cursor = sinceParam ? new Date(sinceParam) : new Date(Date.now() - 5000);
  if (Number.isNaN(cursor.getTime())) {
    cursor = new Date(Date.now() - 5000);
  }

  const encoder = new TextEncoder();
  let closed = false;

  const stream = new ReadableStream({
    async start(controller) {
      const sendEvent = (event: string, data: unknown, id?: string) => {
        if (closed) return;
        let frame = "";
        if (id) frame += `id: ${id}\n`;
        frame += `event: ${event}\n`;
        frame += `data: ${JSON.stringify(data)}\n\n`;
        controller.enqueue(encoder.encode(frame));
      };

      sendEvent("connected", {
        userId: user.id,
        cursor: cursor.toISOString(),
        serverTime: new Date().toISOString(),
      });

      const startedAt = Date.now();
      const maxLifeMs = 45_000; // Clean close before Vercel Hobby timeout so client reconnects seamlessly
      let lastHeartbeat = Date.now();

      while (!closed && Date.now() - startedAt < maxLifeMs) {
        try {
          const newDeliveries = await db
            .select({
              deliveryId: notificationDeliveries.id,
              deliveryStatus: notificationDeliveries.status,
              deliveredAt: notificationDeliveries.deliveredAt,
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
            .where(
              and(
                eq(notificationDeliveries.recipientId, user.id),
                gt(notificationDeliveries.createdAt, cursor)
              )
            )
            .orderBy(asc(notificationDeliveries.createdAt))
            .limit(20);

          if (newDeliveries.length > 0) {
            for (const item of newDeliveries) {
              const ts = new Date(item.createdAt).toISOString();
              sendEvent("notification", item, ts);
              cursor = new Date(item.createdAt);
            }
          } else if (Date.now() - lastHeartbeat >= 10_000) {
            sendEvent("heartbeat", { ts: new Date().toISOString() });
            lastHeartbeat = Date.now();
          }
        } catch (err) {
          console.error("SSE poll error:", err);
        }

        await new Promise((r) => setTimeout(r, 1500));
      }

      if (!closed) {
        sendEvent("reconnect", { cursor: cursor.toISOString() });
        closed = true;
        controller.close();
      }
    },
    cancel() {
      closed = true;
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
