import {
  pgTable,
  uuid,
  text,
  boolean,
  timestamp,
  integer,
  jsonb,
  index,
  uniqueIndex,
  pgEnum,
} from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";

// Enums
export const userRoleEnum = pgEnum("user_role", [
  "admin",
  "operator",
  "developer",
  "recipient",
]);

export const notificationCategoryEnum = pgEnum("notification_category", [
  "info",
  "success",
  "warning",
  "critical",
  "system",
]);

export const notificationPriorityEnum = pgEnum("notification_priority", [
  "low",
  "normal",
  "high",
  "urgent",
]);

export const targetTypeEnum = pgEnum("target_type", [
  "user",
  "channel",
  "broadcast",
]);

export const notificationStatusEnum = pgEnum("notification_status", [
  "queued",
  "sent",
  "failed",
]);

export const deliveryChannelEnum = pgEnum("delivery_channel", [
  "in_app",
  "web_push",
  "webhook",
]);

export const deliveryStatusEnum = pgEnum("delivery_status", [
  "queued",
  "sent",
  "delivered",
  "read",
  "archived",
  "failed",
]);

// 1. Users
export const users = pgTable(
  "users",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    name: text("name").notNull(),
    email: text("email").notNull().unique(),
    passwordHash: text("password_hash").notNull(),
    role: userRoleEnum("role").default("recipient").notNull(),
    locale: text("locale").default("es").notNull(),
    theme: text("theme").default("system").notNull(),
    avatarColor: text("avatar_color").default("#4F46E5").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("users_role_idx").on(table.role)]
);

// 2. Channels / Topics
export const channels = pgTable("channels", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  nameEs: text("name_es").notNull(),
  nameEn: text("name_en").notNull(),
  descriptionEs: text("description_es").notNull(),
  descriptionEn: text("description_en").notNull(),
  color: text("color").default("#6366F1").notNull(),
  isPublic: boolean("is_public").default(true).notNull(),
  createdBy: uuid("created_by").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// 3. Channel Subscriptions
export const channelSubscriptions = pgTable(
  "channel_subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channelId: uuid("channel_id")
      .notNull()
      .references(() => channels.id, { onDelete: "cascade" }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    uniqueIndex("channel_subs_user_channel_idx").on(
      table.userId,
      table.channelId
    ),
  ]
);

// 4. Templates (ES / EN)
export const templates = pgTable("templates", {
  id: uuid("id").defaultRandom().primaryKey(),
  slug: text("slug").notNull().unique(),
  category: notificationCategoryEnum("category").default("info").notNull(),
  priority: notificationPriorityEnum("priority").default("normal").notNull(),
  titleEs: text("title_es").notNull(),
  titleEn: text("title_en").notNull(),
  bodyEs: text("body_es").notNull(),
  bodyEn: text("body_en").notNull(),
  ctaLabelEs: text("cta_label_es"),
  ctaLabelEn: text("cta_label_en"),
  variables: jsonb("variables").$type<string[]>().default([]).notNull(),
  createdBy: uuid("created_by").references(() => users.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// 5. Notifications (Events)
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    idempotencyKey: text("idempotency_key").unique(),
    senderId: uuid("sender_id").references(() => users.id, {
      onDelete: "set null",
    }),
    channelId: uuid("channel_id").references(() => channels.id, {
      onDelete: "set null",
    }),
    templateId: uuid("template_id").references(() => templates.id, {
      onDelete: "set null",
    }),
    targetType: targetTypeEnum("target_type").notNull(),
    targetUserId: uuid("target_user_id").references(() => users.id, {
      onDelete: "set null",
    }),
    category: notificationCategoryEnum("category").default("info").notNull(),
    priority: notificationPriorityEnum("priority").default("normal").notNull(),
    title: text("title").notNull(),
    body: text("body").notNull(),
    ctaLabel: text("cta_label"),
    ctaUrl: text("cta_url"),
    metadata: jsonb("metadata")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    scheduledFor: timestamp("scheduled_for", { withTimezone: true }),
    status: notificationStatusEnum("status").default("sent").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("notifications_created_at_idx").on(table.createdAt),
    index("notifications_scheduled_idx").on(table.status, table.scheduledFor),
  ]
);

// 6. Notification Deliveries (Per-recipient tracking & SSE cursor)
export const notificationDeliveries = pgTable(
  "notification_deliveries",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    notificationId: uuid("notification_id")
      .notNull()
      .references(() => notifications.id, { onDelete: "cascade" }),
    recipientId: uuid("recipient_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    channel: deliveryChannelEnum("channel").default("in_app").notNull(),
    status: deliveryStatusEnum("status").default("sent").notNull(),
    attempts: integer("attempts").default(1).notNull(),
    lastError: text("last_error"),
    deliveredAt: timestamp("delivered_at", { withTimezone: true }),
    readAt: timestamp("read_at", { withTimezone: true }),
    archivedAt: timestamp("archived_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [
    index("deliveries_recipient_status_created_idx").on(
      table.recipientId,
      table.status,
      table.createdAt
    ),
    index("deliveries_recipient_created_idx").on(
      table.recipientId,
      table.createdAt
    ),
    index("deliveries_notification_idx").on(table.notificationId),
  ]
);

// 7. User Preferences & Quiet Hours
export const userPreferences = pgTable("user_preferences", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: uuid("user_id")
    .notNull()
    .unique()
    .references(() => users.id, { onDelete: "cascade" }),
  categoryPrefs: jsonb("category_prefs")
    .$type<Record<string, boolean>>()
    .default({
      info: true,
      success: true,
      warning: true,
      critical: true,
      system: true,
    })
    .notNull(),
  channelPrefs: jsonb("channel_prefs")
    .$type<{ in_app: boolean; web_push: boolean }>()
    .default({ in_app: true, web_push: true })
    .notNull(),
  quietHoursEnabled: boolean("quiet_hours_enabled").default(false).notNull(),
  quietStart: text("quiet_start").default("22:00").notNull(),
  quietEnd: text("quiet_end").default("07:00").notNull(),
  timezone: text("timezone").default("America/Bogota").notNull(),
  criticalBypassQuiet: boolean("critical_bypass_quiet")
    .default(true)
    .notNull(),
  soundEnabled: boolean("sound_enabled").default(true).notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .defaultNow()
    .notNull(),
});

// 8. Web Push Subscriptions
export const pushSubscriptions = pgTable(
  "push_subscriptions",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    endpoint: text("endpoint").notNull().unique(),
    p256dh: text("p256dh").notNull(),
    auth: text("auth").notNull(),
    userAgent: text("user_agent"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("push_subs_user_idx").on(table.userId)]
);

// 9. Hashed API Keys
export const apiKeys = pgTable(
  "api_keys",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    keyPrefix: text("key_prefix").notNull(),
    keyHash: text("key_hash").notNull().unique(),
    scopes: jsonb("scopes")
      .$type<string[]>()
      .default(["notifications:write"])
      .notNull(),
    lastUsedAt: timestamp("last_used_at", { withTimezone: true }),
    revokedAt: timestamp("revoked_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("api_keys_user_idx").on(table.userId)]
);

// 10. Outgoing Webhooks (HMAC-SHA256 + Anti-SSRF)
export const webhooks = pgTable(
  "webhooks",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    url: text("url").notNull(),
    signingSecret: text("signing_secret").notNull(),
    events: jsonb("events")
      .$type<string[]>()
      .default(["notification.sent"])
      .notNull(),
    isActive: boolean("is_active").default(true).notNull(),
    lastStatus: integer("last_status"),
    lastTriggeredAt: timestamp("last_triggered_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("webhooks_user_idx").on(table.userId)]
);

// 11. Audit Logs
export const auditLogs = pgTable(
  "audit_logs",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    actorId: uuid("actor_id").references(() => users.id, {
      onDelete: "set null",
    }),
    action: text("action").notNull(),
    resourceType: text("resource_type").notNull(),
    resourceId: text("resource_id"),
    details: jsonb("details")
      .$type<Record<string, unknown>>()
      .default({})
      .notNull(),
    ipAddress: text("ip_address"),
    createdAt: timestamp("created_at", { withTimezone: true })
      .defaultNow()
      .notNull(),
  },
  (table) => [index("audit_logs_created_idx").on(table.createdAt)]
);

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  preferences: one(userPreferences, {
    fields: [users.id],
    references: [userPreferences.userId],
  }),
  subscriptions: many(channelSubscriptions),
  deliveries: many(notificationDeliveries),
  pushSubscriptions: many(pushSubscriptions),
  apiKeys: many(apiKeys),
  webhooks: many(webhooks),
}));

export const notificationsRelations = relations(
  notifications,
  ({ one, many }) => ({
    sender: one(users, {
      fields: [notifications.senderId],
      references: [users.id],
    }),
    channel: one(channels, {
      fields: [notifications.channelId],
      references: [channels.id],
    }),
    deliveries: many(notificationDeliveries),
  })
);

export const deliveriesRelations = relations(
  notificationDeliveries,
  ({ one }) => ({
    notification: one(notifications, {
      fields: [notificationDeliveries.notificationId],
      references: [notifications.id],
    }),
    recipient: one(users, {
      fields: [notificationDeliveries.recipientId],
      references: [users.id],
    }),
  })
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Channel = typeof channels.$inferSelect;
export type Template = typeof templates.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
export type NotificationDelivery = typeof notificationDeliveries.$inferSelect;
export type UserPreference = typeof userPreferences.$inferSelect;
export type ApiKey = typeof apiKeys.$inferSelect;
export type Webhook = typeof webhooks.$inferSelect;
export type AuditLog = typeof auditLogs.$inferSelect;
