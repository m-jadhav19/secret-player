import { NextResponse } from "next/server";
import { fetchPlayersPayload } from "@/lib/api-handlers";
import { encryptedJson, getOrCreateSession } from "@/lib/api-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { key, setCookie } = await getOrCreateSession(request);
    const headers = new Headers({ "cache-control": "no-store" });
    if (setCookie) headers.set("Set-Cookie", setCookie);
    const data = await fetchPlayersPayload();
    return encryptedJson(data, key, { headers });
  } catch (error) {
    console.error("[api/p GET]", error);
    return NextResponse.json({ e: "players" }, { status: 500 });
  }
}