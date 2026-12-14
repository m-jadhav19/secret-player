import { NextResponse } from "next/server";
import { getOrCreateSession } from "@/lib/api-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Establishes API session: HttpOnly cookie `sp_sid` + cleartext `{ sid, k }` over HTTPS.
 * Opacity ≠ DRM — key is visible to the browser; it only obscures casual DevTools inspection.
 */
async function bootstrapSession(request: Request) {
  const { sessionId, keyB64, setCookie } = await getOrCreateSession(request);
  const headers = new Headers({
    "cache-control": "no-store",
  });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return NextResponse.json({ sid: sessionId, k: keyB64 }, { headers });
}

export async function GET(request: Request) {
  return bootstrapSession(request);
}

export async function POST(request: Request) {
  return bootstrapSession(request);
}