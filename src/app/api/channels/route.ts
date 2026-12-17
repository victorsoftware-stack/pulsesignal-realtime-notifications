import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { channels, channelSubscriptions } from "@/db/schema";
import { eq, asc } from "drizzle-orm";
import { getSessionUser, isAuthorizedRole } from "@/lib/auth/session";
import { createChannelSchema } from "@/lib/validation/schemas";
import { sanitizeText } from "@/lib/security/sanitize";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const allChannels = await db
    .select()
    .from(channels)
    .orderBy(asc(channels.createdAt));

  const userSubs = await db
    .select({ channelId: channelSubscriptions.channelId })
    .from(channelSubscriptions)
    .where(eq(channelSubscriptions.userId, user.id));

  const subSet = new Set(userSubs.map((s) => s.channelId));

  return NextResponse.json({
    channels: allChannels.map((c) => ({
      ...c,
      subscribed: subSet.has(c.id),
    })),
  });
}

export async function POST(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAuthorizedRole(user.role, ["admin"])) {
    return NextResponse.json(
      { error: "Forbidden: admin role required" },
      { status: 403 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = createChannelSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const [created] = await db
    .insert(channels)
    .values({
      slug: parsed.data.slug,
      nameEs: sanitizeText(parsed.data.nameEs),
      nameEn: sanitizeText(parsed.data.nameEn),
      descriptionEs: sanitizeText(parsed.data.descriptionEs),
      descriptionEn: sanitizeText(parsed.data.descriptionEn),
      color: parsed.data.color ?? "#6366F1",
      isPublic: parsed.data.isPublic ?? true,
      createdBy: user.id,
    })
    .returning();

  return NextResponse.json({ channel: created }, { status: 201 });
}
