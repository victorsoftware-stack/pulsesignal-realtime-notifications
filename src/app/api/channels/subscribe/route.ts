import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { channels, channelSubscriptions } from "@/db/schema";
import { and, eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { z } from "zod";

const subSchema = z.object({
  channelId: z.string().uuid(),
  subscribed: z.boolean(),
});

export async function POST(req: NextRequest) {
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

  const parsed = subSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Validation failed" }, { status: 400 });
  }

  const [channel] = await db
    .select()
    .from(channels)
    .where(eq(channels.id, parsed.data.channelId))
    .limit(1);

  if (!channel) {
    return NextResponse.json({ error: "Channel not found" }, { status: 404 });
  }

  if (!channel.isPublic && parsed.data.subscribed && user.role !== "admin") {
    return NextResponse.json(
      { error: "Cannot self-subscribe to a restricted channel" },
      { status: 403 }
    );
  }

  if (parsed.data.subscribed) {
    await db
      .insert(channelSubscriptions)
      .values({ userId: user.id, channelId: channel.id })
      .onConflictDoNothing();
  } else {
    await db
      .delete(channelSubscriptions)
      .where(
        and(
          eq(channelSubscriptions.userId, user.id),
          eq(channelSubscriptions.channelId, channel.id)
        )
      );
  }

  return NextResponse.json({ ok: true, subscribed: parsed.data.subscribed });
}
