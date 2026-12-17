import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { notificationDeliveries } from "@/db/schema";
import { and, eq, inArray } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { deliveryActionSchema } from "@/lib/validation/schemas";

export async function PATCH(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = deliveryActionSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation error", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { action, deliveryIds } = parsed.data;
  const now = new Date();

  if (action === "mark_all_read") {
    await db
      .update(notificationDeliveries)
      .set({ status: "read", readAt: now })
      .where(
        and(
          eq(notificationDeliveries.recipientId, user.id),
          eq(notificationDeliveries.status, "delivered")
        )
      );
    return NextResponse.json({ ok: true });
  }

  if (!deliveryIds || deliveryIds.length === 0) {
    return NextResponse.json(
      { error: "deliveryIds is required for this action" },
      { status: 400 }
    );
  }

  // Strict anti-IDOR ownership check: recipientId MUST match current user
  const ownershipFilter = and(
    eq(notificationDeliveries.recipientId, user.id),
    inArray(notificationDeliveries.id, deliveryIds)
  );

  if (action === "mark_read") {
    await db
      .update(notificationDeliveries)
      .set({ status: "read", readAt: now })
      .where(ownershipFilter);
  } else if (action === "mark_unread") {
    await db
      .update(notificationDeliveries)
      .set({ status: "delivered", readAt: null })
      .where(ownershipFilter);
  } else if (action === "archive") {
    await db
      .update(notificationDeliveries)
      .set({ status: "archived", archivedAt: now })
      .where(ownershipFilter);
  }

  return NextResponse.json({ ok: true });
}
