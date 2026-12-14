import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { deriveSessionKeyMaterial, openJson, sealJson } from "@/lib/api-crypto";

export const SESSION_COOKIE = "sp_sid";

const DEV_SECRET_FALLBACK = "sp-api-dev-secret-fallback-32chars-min!!";

let devSecretWarned = false;

function getServerSecret(): string {
  const fromEnv = process.env.SP_API_SECRET;
  if (fromEnv) return fromEnv;
  if (process.env.NODE_ENV === "development") {
    if (!devSecretWarned) {
      console.warn(
        "[api-session] SP_API_SECRET is not set; using development fallback. Set SP_API_SECRET in production.",
      );
      devSecretWarned = true;
    }
    return DEV_SECRET_FALLBACK;
  }
  throw new Error("SP_API_SECRET is required");
}

/** Ensures server secret is configured (throws in production without SP_API_SECRET). */
export function requireApiSecret(): void {
  void getServerSecret();
}

function readCookie(request: Request, name: string): string | undefined {
  const raw = request.headers.get("cookie");
  if (!raw) return undefined;
  for (const segment of raw.split(";")) {
    const eq = segment.indexOf("=");
    if (eq === -1) continue;
    const key = segment.slice(0, eq).trim();
    if (key !== name) continue;
    return decodeURIComponent(segment.slice(eq + 1).trim());
  }
  return undefined;
}

function buildSessionCookie(sessionId: string): string {
  return [
    `${SESSION_COOKIE}=${encodeURIComponent(sessionId)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
  ].join("; ");
}

export async function getOrCreateSession(
  request: Request,
): Promise<{ sessionId: string; key: CryptoKey; keyB64: string; setCookie?: string }> {
  const secret = getServerSecret();

  let sessionId = readCookie(request, SESSION_COOKIE);
  let setCookie: string | undefined;

  if (!sessionId) {
    sessionId = randomUUID();
    setCookie = buildSessionCookie(sessionId);
  }

  const { key, b64: keyB64 } = await deriveSessionKeyMaterial(sessionId, secret);

  return { sessionId, key, keyB64, setCookie };
}

export async function encryptedJson(
  data: unknown,
  key: CryptoKey,
  init?: ResponseInit,
): Promise<NextResponse> {
  const p = await sealJson(data, key);
  return NextResponse.json({ p }, init);
}

export async function readEncryptedBody<T>(request: Request, key: CryptoKey): Promise<T> {
  const body = (await request.json()) as { p?: string };
  if (typeof body.p !== "string" || !body.p) {
    throw new Error("Missing encrypted payload");
  }
  return openJson<T>(body.p, key);
}