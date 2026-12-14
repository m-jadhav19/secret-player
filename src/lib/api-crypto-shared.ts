const enc = new TextEncoder();
const dec = new TextDecoder();

function getSubtle(): SubtleCrypto {
  if (typeof globalThis.crypto !== "undefined" && globalThis.crypto.subtle) {
    return globalThis.crypto.subtle;
  }
  throw new Error("Web Crypto unavailable");
}

function randomBytes(n: number): Uint8Array {
  const buf = new Uint8Array(n);
  if (typeof globalThis.crypto === "undefined" || !globalThis.crypto.getRandomValues) {
    throw new Error("Web Crypto unavailable");
  }
  globalThis.crypto.getRandomValues(buf);
  return buf;
}

export function b64url(buf: ArrayBuffer | Uint8Array) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  if (typeof Buffer !== "undefined") {
    let s = Buffer.from(u8).toString("base64");
    return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
  }
  let binary = "";
  for (let i = 0; i < u8.length; i++) binary += String.fromCharCode(u8[i]!);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

export function fromB64url(s: string): Uint8Array {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  if (typeof Buffer !== "undefined") {
    return new Uint8Array(Buffer.from(b64, "base64"));
  }
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

async function hkdfSessionRaw(sessionId: string, serverSecret: string): Promise<Uint8Array> {
  const material = await getSubtle().importKey(
    "raw",
    enc.encode(serverSecret),
    "HKDF",
    false,
    ["deriveBits"],
  );
  const bits = await getSubtle().deriveBits(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("sp-api-v1"), info: enc.encode(sessionId) },
    material,
    256,
  );
  return new Uint8Array(bits);
}

export async function deriveSessionKey(sessionId: string, serverSecret: string) {
  const raw = await hkdfSessionRaw(sessionId, serverSecret);
  return getSubtle().importKey(
    "raw",
    raw as unknown as BufferSource,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

/** Deterministic per sid + secret — same material on every instance. */
export async function deriveSessionKeyMaterial(
  sessionId: string,
  serverSecret: string,
): Promise<{ key: CryptoKey; b64: string }> {
  const raw = await hkdfSessionRaw(sessionId, serverSecret);
  const b64 = b64url(raw);
  const key = await importRawAesKey(b64);
  return { key, b64 };
}

export async function importRawAesKey(b64urlKey: string): Promise<CryptoKey> {
  const raw = fromB64url(b64urlKey);
  return getSubtle().importKey("raw", raw as unknown as BufferSource, { name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
}

/** Server session bootstrap: random 256-bit AES key. */
export async function generateRawAesKey(): Promise<{ key: CryptoKey; b64: string }> {
  const raw = randomBytes(32);
  const b64 = b64url(raw);
  const key = await getSubtle().importKey("raw", raw as unknown as BufferSource, { name: "AES-GCM", length: 256 }, false, [
    "encrypt",
    "decrypt",
  ]);
  return { key, b64 };
}

export async function sealJson(data: unknown, key: CryptoKey) {
  const iv = randomBytes(12);
  const ct = await getSubtle().encrypt(
    { name: "AES-GCM", iv: iv as unknown as AesGcmParams["iv"] },
    key,
    enc.encode(JSON.stringify(data)),
  );
  const packed = new Uint8Array(iv.length + ct.byteLength);
  packed.set(iv, 0);
  packed.set(new Uint8Array(ct), iv.length);
  return b64url(packed);
}

export async function openJson<T>(token: string, key: CryptoKey): Promise<T> {
  const packed = fromB64url(token);
  const iv = packed.subarray(0, 12);
  const ct = packed.subarray(12);
  const pt = await getSubtle().decrypt(
    { name: "AES-GCM", iv: iv as unknown as AesGcmParams["iv"] },
    key,
    ct as unknown as BufferSource,
  );
  return JSON.parse(dec.decode(pt)) as T;
}