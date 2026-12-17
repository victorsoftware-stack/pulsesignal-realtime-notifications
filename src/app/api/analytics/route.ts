import { NextRequest, NextResponse } from "next/server";
import { db } from "@/db";
import {
  notifications,
  notificationDeliveries,
  auditLogs,
  users,
} from "@/db/schema";
import { count, desc, eq } from "drizzle-orm";
import { getSessionUser, isAuthorizedRole } from "@/lib/auth/session";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  if (!isAuthorizedRole(user.role, ["admin", "operator", "developer"])) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const { searchParams } = new URL(req.url);
  const exportFormat = searchParams.get("export");

  const [{ totalNotifications }] = await db
    .select({ totalNotifications: count() })
    .from(notifications);

  const deliveryStats = await db
    .select({
      status: notificationDeliveries.status,
      total: count(),
    })
    .from(notificationDeliveries)
    .groupBy(notificationDeliveries.status);

  const byCategory = await db
    .select({
      category: notifications.category,
      total: count(),
    })
    .from(notifications)
    .groupBy(notifications.category);

  const byPriority = await db
    .select({
      priority: notifications.priority,
      total: count(),
    })
    .from(notifications)
    .groupBy(notifications.priority);

  const recentLogs = await db
    .select({
      id: auditLogs.id,
      action: auditLogs.action,
      resourceType: auditLogs.resourceType,
      resourceId: auditLogs.resourceId,
      details: auditLogs.details,
      createdAt: auditLogs.createdAt,
      actorEmail: users.email,
    })
    .from(auditLogs)
    .leftJoin(users, eq(auditLogs.actorId, users.id))
    .orderBy(desc(auditLogs.createdAt))
    .limit(25);

  if (exportFormat === "csv") {
    const header = "id,action,resourceType,resourceId,actorEmail,createdAt\n";
    const lines = recentLogs
      .map(
        (l) =>
          `"${l.id}","${l.action}","${l.resourceType}","${l.resourceId ?? ""}","${l.actorEmail ?? "system"}","${new Date(l.createdAt).toISOString()}"`
      )
      .join("\n");
    return new Response(header + lines, {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": 'attachment; filename="pulsesignal-audit.csv"',
      },
    });
  }

  let totalDeliveries = 0;
  let readCount = 0;
  let archivedCount = 0;
  let failedCount = 0;

  for (const row of deliveryStats) {
    const n = Number(row.total);
    totalDeliveries += n;
    if (row.status === "read") readCount += n;
    if (row.status === "archived") archivedCount += n;
    if (row.status === "failed") failedCount += n;
  }

  const deliveredSuccess = totalDeliveries - failedCount;
  const deliveryRate =
    totalDeliveries > 0
      ? Math.round((deliveredSuccess / totalDeliveries) * 100)
      : 100;
  const readRate =
    deliveredSuccess > 0
      ? Math.round(((readCount + archivedCount) / deliveredSuccess) * 100)
      : 0;

  return NextResponse.json({
    summary: {
      totalNotifications: Number(totalNotifications),
      totalDeliveries,
      deliveryRate,
      readRate,
      failedCount,
    },
    byCategory: byCategory.map((c) => ({
      category: c.category,
      total: Number(c.total),
    })),
    byPriority: byPriority.map((p) => ({
      priority: p.priority,
      total: Number(p.total),
    })),
    recentLogs,
  });
}
