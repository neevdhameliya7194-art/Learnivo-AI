import * as Crypto from 'expo-crypto';

/** RFC 4122 v4 UUID (client-generated, stable across sync). */
export function uuid(): string {
  const c = (globalThis as { crypto?: { randomUUID?: () => string } }).crypto;
  if (c?.randomUUID) return c.randomUUID();
  return Crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}
