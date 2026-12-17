import { isIP } from "node:net";

const BLOCKED_PROTOCOLS = ["javascript:", "data:", "vbscript:", "file:"];

/**
 * Validates a notification Call-To-Action (CTA) URL.
 * Allows relative paths starting with "/" or http/https URLs.
 * Explicitly blocks dangerous schemes like javascript: or data:.
 */
export function isSafeCtaUrl(rawUrl: string | null | undefined): boolean {
  if (!rawUrl) return true;
  const trimmed = rawUrl.trim();
  if (!trimmed) return true;

  const lower = trimmed.toLowerCase();
  if (BLOCKED_PROTOCOLS.some((proto) => lower.startsWith(proto))) {
    return false;
  }

  // Allow relative app paths like /inbox or /dashboard?id=1 (not //evil.com)
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return true;
  }

  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Checks whether an IPv4 or IPv6 address belongs to a private, loopback,
 * link-local, or internal metadata range (anti-SSRF).
 */
export function isPrivateOrReservedIp(ip: string): boolean {
  const cleanIp = ip.replace(/^\[|\]$/g, "").toLowerCase();

  // IPv6 checks
  if (cleanIp === "::1" || cleanIp === "::") return true;
  if (cleanIp.startsWith("fc") || cleanIp.startsWith("fd")) return true; // fc00::/7 ULA
  if (cleanIp.startsWith("fe80:")) return true; // fe80::/10 link-local
  if (cleanIp.startsWith("::ffff:")) {
    const mappedV4 = cleanIp.slice(7);
    return isPrivateOrReservedIp(mappedV4);
  }

  // IPv4 checks
  const parts = cleanIp.split(".").map(Number);
  if (parts.length === 4 && parts.every((n) => !Number.isNaN(n) && n >= 0 && n <= 255)) {
    const [a, b] = parts;
    if (a === 0) return true; // 0.0.0.0/8
    if (a === 10) return true; // 10.0.0.0/8
    if (a === 127) return true; // 127.0.0.0/8 loopback
    if (a === 169 && b === 254) return true; // 169.254.0.0/16 link-local & AWS/GCP metadata
    if (a === 172 && b >= 16 && b <= 31) return true; // 172.16.0.0/12
    if (a === 192 && b === 168) return true; // 192.168.0.0/16
    if (a === 100 && b >= 64 && b <= 127) return true; // 100.64.0.0/10 CGNAT
    if (a >= 224) return true; // Multicast / reserved
  }

  return false;
}

const BLOCKED_HOSTNAMES = new Set([
  "localhost",
  "localhost.localdomain",
  "metadata.google.internal",
  "metadata",
  "169.254.169.254",
]);

/**
 * Validates an outgoing webhook URL against SSRF risks.
 * Enforces HTTPS only, public hostnames, and blocks private/internal IPs.
 */
export function validateWebhookUrl(rawUrl: string): {
  valid: boolean;
  reason?: string;
} {
  try {
    const parsed = new URL(rawUrl.trim());

    if (parsed.protocol !== "https:") {
      return { valid: false, reason: "Webhook URL must use HTTPS" };
    }

    if (parsed.username || parsed.password) {
      return { valid: false, reason: "Credentials in URL are not allowed" };
    }

    const hostname = parsed.hostname.toLowerCase();
    if (!hostname) {
      return { valid: false, reason: "Missing hostname" };
    }

    if (
      BLOCKED_HOSTNAMES.has(hostname) ||
      hostname.endsWith(".local") ||
      hostname.endsWith(".internal") ||
      hostname.endsWith(".localhost")
    ) {
      return { valid: false, reason: "Internal or local hostnames are blocked" };
    }

    if (isIP(hostname) !== 0 && isPrivateOrReservedIp(hostname)) {
      return { valid: false, reason: "Private or reserved IP addresses are blocked" };
    }

    return { valid: true };
  } catch {
    return { valid: false, reason: "Invalid URL format" };
  }
}
