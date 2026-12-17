import bcrypt from "bcryptjs";
import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const BCRYPT_ROUNDS = 10;

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, BCRYPT_ROUNDS);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

/**
 * Generates a prefixed API key (e.g., ps_live_...) and its SHA-256 hash.
 * Only the hash is stored in Neon; the plaintext key is returned once.
 */
export function generateApiKey(): {
  plaintext: string;
  prefix: string;
  hash: string;
} {
  const secret = randomBytes(24).toString("hex");
  const plaintext = `ps_live_${secret}`;
  const prefix = plaintext.slice(0, 14);
  const hash = hashApiKey(plaintext);
  return { plaintext, prefix, hash };
}

export function hashApiKey(plaintext: string): string {
  return createHash("sha256").update(plaintext).digest("hex");
}

export function generateWebhookSecret(): string {
  return `whsec_${randomBytes(24).toString("hex")}`;
}

/**
 * Computes an HMAC-SHA256 signature for outgoing webhook payloads.
 */
export function signWebhookPayload(
  secret: string,
  timestamp: string,
  payload: string
): string {
  const signedContent = `${timestamp}.${payload}`;
  const digest = createHmac("sha256", secret)
    .update(signedContent)
    .digest("hex");
  return `t=${timestamp},v1=${digest}`;
}

export function verifyWebhookSignature(
  secret: string,
  timestamp: string,
  payload: string,
  signatureHeader: string
): boolean {
  const expected = signWebhookPayload(secret, timestamp, payload);
  const a = Buffer.from(expected);
  const b = Buffer.from(signatureHeader);
  if (a.length !== b.length) return false;
  return timingSafeEqual(a, b);
}
