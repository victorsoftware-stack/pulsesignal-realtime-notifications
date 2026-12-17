import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { webhooks, auditLogs } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionUser, isAuthorizedRole } from "@/lib/auth/session";
import { createWebhookSchema } from "@/lib/validation/schemas";
import { generateWebhookSecret } from "@/lib/security/crypto";
import { sanitizeText } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAuthorizedRole(user.role, ["admin", "developer"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const list = await db
    .select({
      id: webhooks.id,
      name: webhooks.name,
      url: webhooks.url,
      events: webhooks.events,
      isActive: webhooks.isActive,
      lastStatus: webhooks.lastStatus,
      lastTriggeredAt: webhooks.lastTriggeredAt,
      createdAt: webhooks.createdAt,
    })
    .from(webhooks)
    .where(eq(webhooks.userId, user.id))
    .orderBy(desc(webhooks.createdAt));

  return NextResponse.json({ webhooks: list });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAuthorizedRole(user.role, ["admin", "developer"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const body = await req.json().catch(() => null);
  const parsed = createWebhookSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const secret = generateWebhookSecret();
  const [created] = await db
    .insert(webhooks)
    .values({
      userId: user.id,
      name: sanitizeText(parsed.data.name),
      url: parsed.data.url.trim(),
      signingSecret: secret,
      events: parsed.data.events,
    })
    .returning();

  await db.insert(auditLogs).values({
    actorId: user.id,
    action: "webhook.created",
    resourceType: "webhook",
    resourceId: created.id,
    details: { name: created.name, url: created.url },
  });

  return NextResponse.json(
    {
      webhook: {
        id: created.id,
        name: created.name,
        url: created.url,
        events: created.events,
        isActive: created.isActive,
        createdAt: created.createdAt,
      },
      signingSecret: secret,
    },
    { status: 201 }
  );
}

export async function DELETE(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAuthorizedRole(user.role, ["admin", "developer"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const id = searchParams.get("id");
  if (!id) {
    return NextResponse.json({ error: "Missing webhook id" }, { status: 400 });
  }

  await db
    .delete(webhooks)
    .where(and(eq(webhooks.id, id), eq(webhooks.userId, user.id)));

  return NextResponse.json({ ok: true });
}
