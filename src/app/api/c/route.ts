import { NextResponse } from "next/server";
import { fetchConcedePayload } from "@/lib/api-handlers";
import { encryptedJson, getOrCreateSession, readEncryptedBody } from "@/lib/api-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { key, setCookie } = await getOrCreateSession(request);
    const body = await readEncryptedBody<Parameters<typeof fetchConcedePayload>[0]>(request, key);
    const data = await fetchConcedePayload(body);
    const headers = new Headers({ "cache-control": "no-store" });
    if (setCookie) headers.set("Set-Cookie", setCookie);
    return encryptedJson(data, key, { headers });
  } catch (error) {
    const status =
      typeof error === "object" && error !== null && "status" in error
        ? (error as { status: number }).status
        : error instanceof Error && error.message.includes("not found")
          ? 404
          : 500;
    if (status === 500) console.error("[api/c POST]", error);
    const e =
      status === 404 ? "unknown" : status === 400 ? "bad_request" : "concede";
    return NextResponse.json({ e }, { status });
  }
}