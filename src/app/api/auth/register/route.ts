import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { users, userPreferences, channels, channelSubscriptions } from "@/db/schema";
import { eq } from "drizzle-orm";
import { registerSchema } from "@/lib/validation/schemas";
import { hashPassword } from "@/lib/security/crypto";
import { sanitizeText } from "@/lib/security/sanitize";
import { signSessionToken, setSessionCookie } from "@/lib/auth/session";
import { checkRateLimit, getClientIp } from "@/lib/security/rate-limit";

export async function POST(req: NextRequest) {
  const ip = getClientIp(req.headers);
  const rl = checkRateLimit(`register:${ip}`, 10, 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      { error: "Too many registration attempts" },
      { status: 429 }
    );
  }

  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const email = parsed.data.email.toLowerCase().trim();
  const [existing] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.email, email))
    .limit(1);

  if (existing) {
    return NextResponse.json(
      { error: "Email is already registered" },
      { status: 409 }
    );
  }

  const passwordHash = await hashPassword(parsed.data.password);
  const [created] = await db
    .insert(users)
    .values({
      name: sanitizeText(parsed.data.name),
      email,
      passwordHash,
      role: "recipient",
      locale: parsed.data.locale ?? "es",
    })
    .returning();

  await db.insert(userPreferences).values({ userId: created.id });

  // Auto-subscribe to public channels
  const publicChannels = await db
    .select({ id: channels.id })
    .from(channels)
    .where(eq(channels.isPublic, true));

  if (publicChannels.length > 0) {
    await db
      .insert(channelSubscriptions)
      .values(
        publicChannels.map((c) => ({ userId: created.id, channelId: c.id }))
      )
      .onConflictDoNothing();
  }

  const token = await signSessionToken({
    sub: created.id,
    email: created.email,
    role: created.role,
    name: created.name,
  });
  await setSessionCookie(token);

  return NextResponse.json(
    {
      user: {
        id: created.id,
        name: created.name,
        email: created.email,
        role: created.role,
        locale: created.locale,
        theme: created.theme,
        avatarColor: created.avatarColor,
      },
    },
    { status: 201 }
  );
}
