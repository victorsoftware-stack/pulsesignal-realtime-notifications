import * as dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config({ path: ".env" });
import { db } from "./index";
import {
  users,
  channels,
  channelSubscriptions,
  templates,
  userPreferences,
  notifications,
  notificationDeliveries,
  auditLogs,
} from "./schema";
import { hashPassword } from "../lib/security/crypto";
import { eq, count } from "drizzle-orm";

export async function runSeed() {
  console.log("🌱 Seeding PulseSignal database...");

  const demoPasswordHash = await hashPassword("PulseDemo2026!");

  const demoUsers = [
    {
      name: "Elena Vance (Admin)",
      email: "admin@pulsesignal.dev",
      passwordHash: demoPasswordHash,
      role: "admin" as const,
      locale: "es",
      avatarColor: "#4F46E5",
    },
    {
      name: "Mateo Silva (Operator)",
      email: "operator@pulsesignal.dev",
      passwordHash: demoPasswordHash,
      role: "operator" as const,
      locale: "es",
      avatarColor: "#0EA5E9",
    },
    {
      name: "Sofia Chen (Developer)",
      email: "developer@pulsesignal.dev",
      passwordHash: demoPasswordHash,
      role: "developer" as const,
      locale: "en",
      avatarColor: "#10B981",
    },
    {
      name: "Lucas Morales (User)",
      email: "user@pulsesignal.dev",
      passwordHash: demoPasswordHash,
      role: "recipient" as const,
      locale: "es",
      avatarColor: "#F59E0B",
    },
  ];

  const userMap = new Map<string, string>();

  for (const u of demoUsers) {
    const [existing] = await db
      .select()
      .from(users)
      .where(eq(users.email, u.email))
      .limit(1);

    if (existing) {
      userMap.set(u.email, existing.id);
    } else {
      const [inserted] = await db.insert(users).values(u).returning();
      userMap.set(u.email, inserted.id);
      await db.insert(userPreferences).values({
        userId: inserted.id,
      });
    }
  }

  const adminId = userMap.get("admin@pulsesignal.dev")!;
  const allUserIds = Array.from(userMap.values());

  // Channels
  const seedChannels = [
    {
      slug: "ops-alerts",
      nameEs: "Alertas de Operación",
      nameEn: "Operations Alerts",
      descriptionEs: "Incidentes críticos de infraestructura, latencia y disponibilidad.",
      descriptionEn: "Critical infrastructure incidents, latency, and uptime alerts.",
      color: "#EF4444",
      isPublic: true,
      createdBy: adminId,
    },
    {
      slug: "deployments",
      nameEs: "Despliegues CI/CD",
      nameEn: "CI/CD Deployments",
      descriptionEs: "Eventos de compilación, migraciones y lanzamientos a producción.",
      descriptionEn: "Build events, database migrations, and production releases.",
      color: "#10B981",
      isPublic: true,
      createdBy: adminId,
    },
    {
      slug: "security-audit",
      nameEs: "Seguridad y Auditoría",
      nameEn: "Security & Audit",
      descriptionEs: "Accesos inusuales, rotación de llaves y alertas OWASP.",
      descriptionEn: "Unusual logins, key rotations, and OWASP security notices.",
      color: "#F59E0B",
      isPublic: false,
      createdBy: adminId,
    },
    {
      slug: "product-updates",
      nameEs: "Novedades del Producto",
      nameEn: "Product Updates",
      descriptionEs: "Anuncios generales, mejoras de plataforma y notas de versión.",
      descriptionEn: "General announcements, platform improvements, and release notes.",
      color: "#6366F1",
      isPublic: true,
      createdBy: adminId,
    },
  ];

  const channelMap = new Map<string, string>();
  for (const ch of seedChannels) {
    const [existing] = await db
      .select()
      .from(channels)
      .where(eq(channels.slug, ch.slug))
      .limit(1);

    if (existing) {
      channelMap.set(ch.slug, existing.id);
    } else {
      const [inserted] = await db.insert(channels).values(ch).returning();
      channelMap.set(ch.slug, inserted.id);
    }
  }

  // Subscribe all demo users to public channels
  for (const uid of allUserIds) {
    for (const slug of ["ops-alerts", "deployments", "product-updates"]) {
      const cid = channelMap.get(slug)!;
      await db
        .insert(channelSubscriptions)
        .values({ userId: uid, channelId: cid })
        .onConflictDoNothing();
    }
  }

  // Templates
  const seedTemplates = [
    {
      slug: "deploy-success",
      category: "success" as const,
      priority: "normal" as const,
      titleEs: "Despliegue completado en {{entorno}}",
      titleEn: "Deployment completed in {{entorno}}",
      bodyEs: "El servicio {{servicio}} fue desplegado exitosamente por {{usuario}} (versión {{version}}).",
      bodyEn: "Service {{servicio}} was deployed successfully by {{usuario}} (version {{version}}).",
      ctaLabelEs: "Ver detalles",
      ctaLabelEn: "View details",
      variables: ["entorno", "servicio", "usuario", "version"],
      createdBy: adminId,
    },
    {
      slug: "latency-warning",
      category: "warning" as const,
      priority: "high" as const,
      titleEs: "Latencia elevada en {{servicio}}",
      titleEn: "High latency detected on {{servicio}}",
      bodyEs: "El tiempo de respuesta p95 superó los {{umbral}}ms en la región {{region}}.",
      bodyEn: "p95 response time exceeded {{umbral}}ms in region {{region}}.",
      ctaLabelEs: "Inspeccionar métricas",
      ctaLabelEn: "Inspect metrics",
      variables: ["servicio", "umbral", "region"],
      createdBy: adminId,
    },
    {
      slug: "critical-outage",
      category: "critical" as const,
      priority: "urgent" as const,
      titleEs: "Incidente crítico: {{recurso}}",
      titleEn: "Critical incident: {{recurso}}",
      bodyEs: "Se requiere atención inmediata en {{recurso}}. Impacto reportado: {{impacto}}.",
      bodyEn: "Immediate attention required on {{recurso}}. Reported impact: {{impacto}}.",
      ctaLabelEs: "Abrir consola",
      ctaLabelEn: "Open console",
      variables: ["recurso", "impacto"],
      createdBy: adminId,
    },
  ];

  for (const tpl of seedTemplates) {
    await db.insert(templates).values(tpl).onConflictDoNothing();
  }

  // Initial Notifications (only if table is empty)
  const [{ total }] = await db.select({ total: count() }).from(notifications);
  if (Number(total) === 0) {
    const sampleEvents = [
      {
        idempotencyKey: "seed-welcome-broadcast",
        senderId: adminId,
        targetType: "broadcast" as const,
        category: "system" as const,
        priority: "normal" as const,
        title: "Bienvenido a PulseSignal / Welcome to PulseSignal",
        body: "El canal SSE en tiempo real y la base de datos Neon están operando con latencia óptima.",
        ctaLabel: "Explorar preferencias",
        ctaUrl: "/preferences",
        status: "sent" as const,
      },
      {
        idempotencyKey: "seed-deploy-prod",
        senderId: adminId,
        channelId: channelMap.get("deployments")!,
        targetType: "channel" as const,
        category: "success" as const,
        priority: "normal" as const,
        title: "Despliegue completado en producción",
        body: "El servicio api-gateway v2.4.0 está activo con 0 errores.",
        ctaLabel: "Ver métricas",
        ctaUrl: "/analytics",
        status: "sent" as const,
      },
      {
        idempotencyKey: "seed-latency-warn",
        senderId: adminId,
        channelId: channelMap.get("ops-alerts")!,
        targetType: "channel" as const,
        category: "warning" as const,
        priority: "high" as const,
        title: "Pico de latencia en us-east-1",
        body: "Se detectó un incremento temporal de 240ms en el pool de conexiones.",
        status: "sent" as const,
      },
    ];

    for (const ev of sampleEvents) {
      const [inserted] = await db.insert(notifications).values(ev).returning();
      await db.insert(notificationDeliveries).values(
        allUserIds.map((uid) => ({
          notificationId: inserted.id,
          recipientId: uid,
          channel: "in_app" as const,
          status: "delivered" as const,
          deliveredAt: new Date(),
        }))
      );
    }

    await db.insert(auditLogs).values({
      actorId: adminId,
      action: "system.seeded",
      resourceType: "database",
      details: { users: allUserIds.length, channels: seedChannels.length },
    });
  }

  console.log("✅ Seed completed successfully.");
}

if (require.main === module) {
  runSeed()
    .then(() => process.exit(0))
    .catch((err) => {
      console.error("❌ Seed error:", err);
      process.exit(1);
    });
}
