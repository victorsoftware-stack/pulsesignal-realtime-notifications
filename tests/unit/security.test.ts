import { describe, it, expect } from "vitest";
import {
  isSafeCtaUrl,
  isPrivateOrReservedIp,
  validateWebhookUrl,
} from "@/lib/security/url";
import { sanitizeText, renderTemplateString } from "@/lib/security/sanitize";
import {
  generateApiKey,
  hashApiKey,
  signWebhookPayload,
  verifyWebhookSignature,
} from "@/lib/security/crypto";
import { isSuppressedByQuietHours } from "@/lib/notifications/quiet-hours";
import { checkRateLimit } from "@/lib/security/rate-limit";

describe("OWASP Security Controls", () => {
  it("blocks dangerous CTA URL schemes (anti-XSS)", () => {
    expect(isSafeCtaUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeCtaUrl("JAVASCRIPT:void(0)")).toBe(false);
    expect(isSafeCtaUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
    expect(isSafeCtaUrl("vbscript:msgbox(1)")).toBe(false);
    expect(isSafeCtaUrl("//evil.com/phish")).toBe(false);

    expect(isSafeCtaUrl("/dashboard")).toBe(true);
    expect(isSafeCtaUrl("https://pulsesignal.dev/docs")).toBe(true);
    expect(isSafeCtaUrl(null)).toBe(true);
  });

  it("blocks private, loopback, and metadata IPs/URLs for webhooks (anti-SSRF)", () => {
    expect(isPrivateOrReservedIp("127.0.0.1")).toBe(true);
    expect(isPrivateOrReservedIp("10.0.0.5")).toBe(true);
    expect(isPrivateOrReservedIp("172.16.10.2")).toBe(true);
    expect(isPrivateOrReservedIp("192.168.1.100")).toBe(true);
    expect(isPrivateOrReservedIp("169.254.169.254")).toBe(true);
    expect(isPrivateOrReservedIp("::1")).toBe(true);
    expect(isPrivateOrReservedIp("8.8.8.8")).toBe(false);

    expect(validateWebhookUrl("http://example.com/hook").valid).toBe(false);
    expect(validateWebhookUrl("https://localhost/hook").valid).toBe(false);
    expect(validateWebhookUrl("https://169.254.169.254/latest").valid).toBe(false);
    expect(validateWebhookUrl("https://metadata.google.internal/v1").valid).toBe(false);
    expect(validateWebhookUrl("https://192.168.0.10/hook").valid).toBe(false);
    expect(validateWebhookUrl("https://hooks.example.com/pulsesignal").valid).toBe(true);
  });

  it("sanitizes HTML angle brackets in text and template variables", () => {
    expect(sanitizeText("<script>alert(1)</script>")).toBe(
      "&lt;script&gt;alert(1)&lt;/script&gt;"
    );
    const rendered = renderTemplateString("Hola {{usuario}}, alerta en {{recurso}}", {
      usuario: "<b>Elena</b>",
      recurso: "api-gateway",
    });
    expect(rendered).toBe("Hola &lt;b&gt;Elena&lt;/b&gt;, alerta en api-gateway");
  });

  it("hashes API keys and verifies HMAC-SHA256 webhook signatures", () => {
    const key = generateApiKey();
    expect(key.plaintext.startsWith("ps_live_")).toBe(true);
    expect(hashApiKey(key.plaintext)).toBe(key.hash);

    const secret = "whsec_test_secret";
    const ts = "1700000000";
    const payload = JSON.stringify({ event: "notification.sent" });
    const sig = signWebhookPayload(secret, ts, payload);

    expect(verifyWebhookSignature(secret, ts, payload, sig)).toBe(true);
    expect(verifyWebhookSignature(secret, ts, payload + "x", sig)).toBe(false);
  });

  it("enforces rate limiting per window", () => {
    const key = `test-rl-${Date.now()}`;
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 10_000).allowed).toBe(false);
  });
});

describe("Quiet Hours & Fatigue Control", () => {
  it("suppresses non-critical notifications during overnight quiet hours and allows critical bypass", () => {
    const config = {
      quietHoursEnabled: true,
      quietStart: "22:00",
      quietEnd: "07:00",
      timezone: "UTC",
      criticalBypassQuiet: true,
    };

    const at23UTC = new Date("2026-12-17T23:30:00Z");
    const at14UTC = new Date("2026-12-17T14:00:00Z");

    expect(isSuppressedByQuietHours(config, "info", "normal", at23UTC)).toBe(true);
    expect(isSuppressedByQuietHours(config, "critical", "urgent", at23UTC)).toBe(false);
    expect(isSuppressedByQuietHours(config, "info", "normal", at14UTC)).toBe(false);
  });
});
