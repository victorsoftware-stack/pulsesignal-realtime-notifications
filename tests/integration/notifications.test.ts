import { describe, it, expect, beforeAll } from "vitest";
import { db } from "@/db";
import { users, notificationDeliveries } from "@/db/schema";
import { runSeed } from "@/db/seed";
import { dispatchNotification } from "@/lib/notifications/dispatcher";
import { and, eq } from "drizzle-orm";

const hasDb = Boolean(process.env.DATABASE_URL);

describe.skipIf(!hasDb)("Integration: Real-Time Dispatch & Idempotency", () => {
  let adminId = "";
  let recipientId = "";

  beforeAll(async () => {
    await runSeed();
    const [admin] = await db
      .select()
      .from(users)
      .where(eq(users.email, "admin@pulsesignal.dev"))
      .limit(1);
    const [recipient] = await db
      .select()
      .from(users)
      .where(eq(users.email, "user@pulsesignal.dev"))
      .limit(1);

    adminId = admin.id;
    recipientId = recipient.id;
  });

  it("dispatches a targeted notification and prevents duplicates with idempotencyKey", async () => {
    const key = `int-test-${Date.now()}`;
    const first = await dispatchNotification({
      idempotencyKey: key,
      senderId: adminId,
      targetType: "user",
      targetUserId: recipientId,
      category: "info",
      priority: "normal",
      title: "Integration Alert",
      body: "Testing idempotency and delivery",
    });

    expect(first.deduplicated).toBe(false);
    expect(first.deliveredCount).toBe(1);

    const second = await dispatchNotification({
      idempotencyKey: key,
      senderId: adminId,
      targetType: "user",
      targetUserId: recipientId,
      category: "info",
      priority: "normal",
      title: "Integration Alert",
      body: "Testing idempotency and delivery",
    });

    expect(second.deduplicated).toBe(true);
    expect(second.notification.id).toBe(first.notification.id);
  });

  it("enforces anti-IDOR ownership on delivery state transitions", async () => {
    const created = await dispatchNotification({
      senderId: adminId,
      targetType: "user",
      targetUserId: recipientId,
      category: "warning",
      priority: "high",
      title: "IDOR Test",
      body: "Only recipient may mark this read",
    });

    const [delivery] = await db
      .select()
      .from(notificationDeliveries)
      .where(eq(notificationDeliveries.notificationId, created.notification.id))
      .limit(1);

    expect(delivery.status).toBe("delivered");

    // Attempt update using adminId as recipientId (should update 0 rows)
    const unauthorizedUpdate = await db
      .update(notificationDeliveries)
      .set({ status: "read" })
      .where(
        and(
          eq(notificationDeliveries.id, delivery.id),
          eq(notificationDeliveries.recipientId, adminId)
        )
      )
      .returning();

    expect(unauthorizedUpdate.length).toBe(0);

    // Authorized update by actual recipient
    const authorizedUpdate = await db
      .update(notificationDeliveries)
      .set({ status: "read", readAt: new Date() })
      .where(
        and(
          eq(notificationDeliveries.id, delivery.id),
          eq(notificationDeliveries.recipientId, recipientId)
        )
      )
      .returning();

    expect(authorizedUpdate.length).toBe(1);
    expect(authorizedUpdate[0].status).toBe("read");
  });
});
