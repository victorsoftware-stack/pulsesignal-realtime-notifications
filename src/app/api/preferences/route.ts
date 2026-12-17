import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { userPreferences, users } from "@/db/schema";
import { eq } from "drizzle-orm";
import { getSessionUser } from "@/lib/auth/session";
import { preferencesSchema } from "@/lib/validation/schemas";

export const dynamic = "force-dynamic";

export async function GET() {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let [prefs] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, user.id))
    .limit(1);

  if (!prefs) {
    [prefs] = await db
      .insert(userPreferences)
      .values({ userId: user.id })
      .returning();
  }

  return NextResponse.json({
    preferences: prefs,
    locale: user.locale,
    theme: user.theme,
  });
}

export async function PUT(req: NextRequest) {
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

  const parsed = preferencesSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Validation failed", details: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { locale, theme, ...prefFields } = parsed.data;

  if (locale || theme) {
    await db
      .update(users)
      .set({
        ...(locale ? { locale } : {}),
        ...(theme ? { theme } : {}),
      })
      .where(eq(users.id, user.id));
  }

  const [existing] = await db
    .select()
    .from(userPreferences)
    .where(eq(userPreferences.userId, user.id))
    .limit(1);

  if (!existing) {
    const [created] = await db
      .insert(userPreferences)
      .values({
        userId: user.id,
        ...prefFields,
      })
      .returning();
    return NextResponse.json({ preferences: created });
  }

  const [updated] = await db
    .update(userPreferences)
    .set({
      ...prefFields,
      updatedAt: new Date(),
    })
    .where(eq(userPreferences.userId, user.id))
    .returning();

  return NextResponse.json({ preferences: updated });
}
