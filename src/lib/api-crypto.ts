import { webcrypto } from "node:crypto";

const enc = new TextEncoder();
const dec = new TextDecoder();

function b64url(buf: ArrayBuffer | Uint8Array) {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  let s = Buffer.from(u8).toString("base64");
  return s.replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}
function fromB64url(s: string) {
  const pad = "=".repeat((4 - (s.length % 4)) % 4);
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  return Buffer.from(b64, "base64");
}

export async function deriveSessionKey(sessionId: string, serverSecret: string) {
  const material = await webcrypto.subtle.importKey(
    "raw",
    enc.encode(serverSecret),
    "HKDF",
    false,
    ["deriveKey"],
  );
  return webcrypto.subtle.deriveKey(
    { name: "HKDF", hash: "SHA-256", salt: enc.encode("sp-api-v1"), info: enc.encode(sessionId) },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["encrypt", "decrypt"],
  );
}

export async function sealJson(data: unknown, key: CryptoKey) {
  const iv = webcrypto.getRandomValues(new Uint8Array(12));
  const ct = await webcrypto.subtle.encrypt(
    { name: "AES-GCM", iv },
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
  const pt = await webcrypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return JSON.parse(dec.decode(pt)) as T;
}