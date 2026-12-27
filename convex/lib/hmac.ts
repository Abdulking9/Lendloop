/**
 * HMAC-SHA256 helpers built on the Web Crypto API so they run in Convex,
 * Next.js, and Vitest without Node-only crypto bindings.
 */

export const SIGNATURE_HEADER = "X-LendLoop-Signature";
export const TIMESTAMP_HEADER = "X-LendLoop-Timestamp";
export const REPLAY_WINDOW_SECONDS = 300;

const encoder = new TextEncoder();

export function canonicalPayload(
  timestamp: string,
  method: string,
  path: string,
  body: string,
): string {
  return `${timestamp}.${method.toUpperCase()}.${path}.${body}`;
}

export function bufferToHex(buffer: ArrayBuffer): string {
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, "0"))
    .join("");
}

export function timingSafeEqual(left: string, right: string): boolean {
  if (left.length !== right.length) {
    return false;
  }

  let mismatch = 0;
  for (let index = 0; index < left.length; index += 1) {
    mismatch |= left.charCodeAt(index) ^ right.charCodeAt(index);
  }
  return mismatch === 0;
}

export function parseUnixTimestamp(timestamp: string): number | null {
  if (!/^\d{10,13}$/.test(timestamp)) {
    return null;
  }
  const value = Number(timestamp);
  if (!Number.isFinite(value)) {
    return null;
  }
  return timestamp.length >= 13 ? Math.floor(value / 1000) : value;
}

export function isTimestampFresh(
  timestamp: string,
  nowMs: number = Date.now(),
  windowSeconds: number = REPLAY_WINDOW_SECONDS,
): boolean {
  const unixSeconds = parseUnixTimestamp(timestamp);
  if (unixSeconds === null) {
    return false;
  }
  const deltaSeconds = Math.abs(Math.floor(nowMs / 1000) - unixSeconds);
  return deltaSeconds <= windowSeconds;
}

async function importHmacKey(secret: string): Promise<CryptoKey> {
  return crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
}

export async function signHmacSha256(
  secret: string,
  message: string,
): Promise<string> {
  const key = await importHmacKey(secret);
  const signature = await crypto.subtle.sign(
    "HMAC",
    key,
    encoder.encode(message),
  );
  return bufferToHex(signature);
}

export async function signRequest(options: {
  secret: string;
  timestamp: string;
  method: string;
  path: string;
  body: string;
}): Promise<string> {
  return signHmacSha256(
    options.secret,
    canonicalPayload(
      options.timestamp,
      options.method,
      options.path,
      options.body,
    ),
  );
}

export type VerifyResult =
  | { ok: true }
  | { ok: false; reason: "missing" | "stale" | "mismatch" };

export async function verifySignedRequest(options: {
  secret: string;
  timestamp: string | null;
  signature: string | null;
  method: string;
  path: string;
  body: string;
  nowMs?: number;
}): Promise<VerifyResult> {
  if (!options.timestamp || !options.signature) {
    return { ok: false, reason: "missing" };
  }

  if (!isTimestampFresh(options.timestamp, options.nowMs)) {
    return { ok: false, reason: "stale" };
  }

  const expected = await signRequest({
    secret: options.secret,
    timestamp: options.timestamp,
    method: options.method,
    path: options.path,
    body: options.body,
  });

  const received = options.signature.trim().toLowerCase();
  if (!timingSafeEqual(expected, received)) {
    return { ok: false, reason: "mismatch" };
  }

  return { ok: true };
}

export function currentUnixTimestamp(nowMs: number = Date.now()): string {
  return String(Math.floor(nowMs / 1000));
}
