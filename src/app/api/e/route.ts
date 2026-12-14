import { encryptedJson, getOrCreateSession } from "@/lib/api-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function envelopeBootstrap(request: Request) {
  const { key, setCookie } = await getOrCreateSession(request);
  const headers = new Headers({ "cache-control": "no-store" });
  if (setCookie) headers.set("Set-Cookie", setCookie);
  return encryptedJson({ ok: true, v: 1 }, key, { headers });
}

export async function GET(request: Request) {
  return envelopeBootstrap(request);
}

export async function POST(request: Request) {
  return envelopeBootstrap(request);
}