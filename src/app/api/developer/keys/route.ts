import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { apiKeys, auditLogs } from "@/db/schema";
import { and, desc, eq } from "drizzle-orm";
import { getSessionUser, isAuthorizedRole } from "@/lib/auth/session";
import { createApiKeySchema } from "@/lib/validation/schemas";
import { generateApiKey } from "@/lib/security/crypto";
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

  const keys = await db
    .select({
      id: apiKeys.id,
      name: apiKeys.name,
      keyPrefix: apiKeys.keyPrefix,
      scopes: apiKeys.scopes,
      lastUsedAt: apiKeys.lastUsedAt,
      revokedAt: apiKeys.revokedAt,
      createdAt: apiKeys.createdAt,
    })
    .from(apiKeys)
    .where(eq(apiKeys.userId, user.id))
    .orderBy(desc(apiKeys.createdAt));

  return NextResponse.json({ keys });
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
  const parsed = createApiKeySchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { plaintext, prefix, hash } = generateApiKey();
  const [created] = await db
    .insert(apiKeys)
    .values({
      userId: user.id,
      name: sanitizeText(parsed.data.name),
      keyPrefix: prefix,
      keyHash: hash,
      scopes: parsed.data.scopes,
    })
    .returning();

  await db.insert(auditLogs).values({
    actorId: user.id,
    action: "apikey.created",
    resourceType: "api_key",
    resourceId: created.id,
    details: { name: created.name, prefix },
  });

  return NextResponse.json(
    {
      key: {
        id: created.id,
        name: created.name,
        keyPrefix: created.keyPrefix,
        scopes: created.scopes,
        createdAt: created.createdAt,
      },
      plaintextKey: plaintext,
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
    return NextResponse.json({ error: "Missing key id" }, { status: 400 });
  }

  await db
    .update(apiKeys)
    .set({ revokedAt: new Date() })
    .where(and(eq(apiKeys.id, id), eq(apiKeys.userId, user.id)));

  return NextResponse.json({ ok: true });
}
