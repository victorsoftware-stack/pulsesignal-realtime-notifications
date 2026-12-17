import { z } from "zod";
import { isSafeCtaUrl, validateWebhookUrl } from "@/lib/security/url";

export const loginSchema = z.object({
  email: z.string().email().max(255),
  password: z.string().min(6).max(128),
});

export const registerSchema = z.object({
  name: z.string().min(2).max(80),
  email: z.string().email().max(255),
  password: z.string().min(8).max(128),
  locale: z.enum(["es", "en"]).optional(),
});

export const sendNotificationSchema = z
  .object({
    idempotencyKey: z.string().min(4).max(128).optional(),
    targetType: z.enum(["user", "channel", "broadcast"]),
    targetUserId: z.string().uuid().optional(),
    channelId: z.string().uuid().optional(),
    templateId: z.string().uuid().optional(),
    category: z.enum(["info", "success", "warning", "critical", "system"]),
    priority: z.enum(["low", "normal", "high", "urgent"]),
    title: z.string().min(1).max(160),
    body: z.string().min(1).max(2000),
    ctaLabel: z.string().max(60).optional().nullable(),
    ctaUrl: z
      .string()
      .max(512)
      .optional()
      .nullable()
      .refine((val) => isSafeCtaUrl(val), {
        message: "CTA URL uses an unsafe or invalid scheme",
      }),
    variables: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).optional(),
    scheduledFor: z.string().datetime().optional().nullable(),
  })
  .superRefine((data, ctx) => {
    if (data.targetType === "user" && !data.targetUserId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "targetUserId is required when targetType is 'user'",
        path: ["targetUserId"],
      });
    }
    if (data.targetType === "channel" && !data.channelId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: "channelId is required when targetType is 'channel'",
        path: ["channelId"],
      });
    }
  });

export const deliveryActionSchema = z.object({
  action: z.enum(["mark_read", "mark_unread", "archive", "mark_all_read"]),
  deliveryIds: z.array(z.string().uuid()).optional(),
});

export const preferencesSchema = z.object({
  categoryPrefs: z
    .object({
      info: z.boolean(),
      success: z.boolean(),
      warning: z.boolean(),
      critical: z.boolean(),
      system: z.boolean(),
    })
    .optional(),
  channelPrefs: z
    .object({
      in_app: z.boolean(),
      web_push: z.boolean(),
    })
    .optional(),
  quietHoursEnabled: z.boolean().optional(),
  quietStart: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  quietEnd: z
    .string()
    .regex(/^\d{2}:\d{2}$/)
    .optional(),
  timezone: z.string().min(2).max(64).optional(),
  criticalBypassQuiet: z.boolean().optional(),
  soundEnabled: z.boolean().optional(),
  locale: z.enum(["es", "en"]).optional(),
  theme: z.enum(["light", "dark", "system"]).optional(),
});

export const createChannelSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(60)
    .regex(/^[a-z0-9-]+$/),
  nameEs: z.string().min(2).max(80),
  nameEn: z.string().min(2).max(80),
  descriptionEs: z.string().min(4).max(240),
  descriptionEn: z.string().min(4).max(240),
  color: z
    .string()
    .regex(/^#[0-9a-fA-F]{6}$/)
    .optional(),
  isPublic: z.boolean().optional(),
});

export const createTemplateSchema = z.object({
  slug: z
    .string()
    .min(2)
    .max(80)
    .regex(/^[a-z0-9-]+$/),
  category: z.enum(["info", "success", "warning", "critical", "system"]),
  priority: z.enum(["low", "normal", "high", "urgent"]),
  titleEs: z.string().min(1).max(160),
  titleEn: z.string().min(1).max(160),
  bodyEs: z.string().min(1).max(2000),
  bodyEn: z.string().min(1).max(2000),
  ctaLabelEs: z.string().max(60).optional().nullable(),
  ctaLabelEn: z.string().max(60).optional().nullable(),
  variables: z.array(z.string().max(40)).max(20).optional(),
});

export const createApiKeySchema = z.object({
  name: z.string().min(2).max(80),
  scopes: z.array(z.enum(["notifications:write", "notifications:read"])).min(1),
});

export const createWebhookSchema = z.object({
  name: z.string().min(2).max(80),
  url: z
    .string()
    .url()
    .max(512)
    .superRefine((val, ctx) => {
      const check = validateWebhookUrl(val);
      if (!check.valid) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: check.reason || "Invalid webhook URL",
        });
      }
    }),
  events: z.array(z.string()).min(1),
});

export const pushSubscriptionSchema = z.object({
  endpoint: z.string().url().max(1000),
  keys: z.object({
    p256dh: z.string().min(10).max(500),
    auth: z.string().min(10).max(500),
  }),
});
