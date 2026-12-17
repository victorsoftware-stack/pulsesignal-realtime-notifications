import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import { notifications } from "@/db/schema";
import { and, eq, lte } from "drizzle-orm";
import { getSessionUser, isAuthorizedRole } from "@/lib/auth/session";
import { fanOutNotification } from "@/lib/notifications/dispatcher";

export const dynamic = "force-dynamic";

async function processDueNotifications(req: NextRequest) {
  const cronSecret = process.env.CRON_SECRET;
  const authHeader = req.headers.get("authorization");
  const isCronAuthorized =
    Boolean(cronSecret) && authHeader === `Bearer ${cronSecret}`;

  if (!isCronAuthorized) {
    const user = await getSessionUser();
    if (!user || !isAuthorizedRole(user.role, ["admin", "operator"])) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const now = new Date();
  const due = await db
    .select()
    .from(notifications)
    .where(
      and(
        eq(notifications.status, "queued"),
        lte(notifications.scheduledFor, now)
      )
    )
    .limit(50);

  let processed = 0;
  for (const item of due) {
    await db
      .update(notifications)
      .set({ status: "sent" })
      .where(eq(notifications.id, item.id));
    await fanOutNotification(item, item.senderId);
    processed++;
  }

  return NextResponse.json({ ok: true, processed });
}

export async function GET(req: NextRequest) {
  return processDueNotifications(req);
}

export async function POST(req: NextRequest) {
  return processDueNotifications(req);
}
