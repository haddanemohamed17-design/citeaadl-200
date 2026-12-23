const PBKDF2_ITERATIONS = 100000;

function bytesToBase64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i += 1) {
    bin += String.fromCharCode(bytes[i]);
  }
  return btoa(bin);
}

function base64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i += 1) {
    bytes[i] = bin.charCodeAt(i);
  }
  return bytes;
}

export function generateSalt(): string {
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  return bytesToBase64(bytes);
}

export async function hashPassword(password: string, saltBase64: string, iterations = PBKDF2_ITERATIONS): Promise<string> {
  if (typeof crypto !== "undefined" && crypto.subtle) {
    const enc = new TextEncoder();
    const keyMaterial = await crypto.subtle.importKey(
      "raw",
      enc.encode(password),
      { name: "PBKDF2" },
      false,
      ["deriveBits"]
    );
    const rawSalt = base64ToBytes(saltBase64);
    const saltBuf = new ArrayBuffer(rawSalt.byteLength);
    new Uint8Array(saltBuf).set(rawSalt);
    const bits = await crypto.subtle.deriveBits(
      {
        name: "PBKDF2",
        salt: saltBuf,
        iterations,
        hash: "SHA-256",
      },
      keyMaterial,
      256
    );
    return bytesToBase64(new Uint8Array(bits));
  }
  // Fallback deterministic digest if SubtleCrypto unavailable in non-secure HTTP context
  let h = 2166136261;
  const input = `${saltBase64}:${password}:${iterations}`;
  for (let i = 0; i < input.length; i += 1) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `fb_${(h >>> 0).toString(16)}`;
}

export async function verifyPassword(
  password: string,
  expectedHash: string,
  saltBase64: string,
  iterations = PBKDF2_ITERATIONS
): Promise<boolean> {
  const computed = await hashPassword(password, saltBase64, iterations);
  if (computed.length !== expectedHash.length) return false;
  let diff = 0;
  for (let i = 0; i < computed.length; i += 1) {
    diff |= computed.charCodeAt(i) ^ expectedHash.charCodeAt(i);
  }
  return diff === 0;
}

export function getIterations(): number {
  return PBKDF2_ITERATIONS;
}

/**
 * Lightweight reversible obfuscation strictly for the opt-in "Remember on this device"
 * convenience feature requested by the user. Never used as the auth verifier.
 */
export function encodeDeviceToken(value: string): string {
  try {
    const bytes = new TextEncoder().encode(value);
    const key = 0x5a;
    const masked = new Uint8Array(bytes.length);
    for (let i = 0; i < bytes.length; i += 1) {
      masked[i] = bytes[i] ^ ((key + i * 7) & 0xff);
    }
    return bytesToBase64(masked);
  } catch {
    return "";
  }
}

export function decodeDeviceToken(token: string): string {
  try {
    const masked = base64ToBytes(token);
    const key = 0x5a;
    const bytes = new Uint8Array(masked.length);
    for (let i = 0; i < masked.length; i += 1) {
      bytes[i] = masked[i] ^ ((key + i * 7) & 0xff);
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return "";
  }
}
