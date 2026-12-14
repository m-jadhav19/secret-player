import { NextResponse } from "next/server";
import { fetchPuzzleGetPayload, fetchPuzzlePostPayload } from "@/lib/api-handlers";
import { encryptedJson, getOrCreateSession, readEncryptedBody } from "@/lib/api-session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const { key, setCookie } = await getOrCreateSession(request);
    const headers = new Headers({ "cache-control": "no-store" });
    if (setCookie) headers.set("Set-Cookie", setCookie);
    const data = await fetchPuzzleGetPayload();
    return encryptedJson(data, key, { headers });
  } catch (error) {
    console.error("[api/z GET]", error);
    return NextResponse.json({ e: "puzzle" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const { key, setCookie } = await getOrCreateSession(request);
    const body = await readEncryptedBody<{ kd?: string; kind?: string }>(request, key);
    const data = await fetchPuzzlePostPayload(body);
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
    if (status === 500) console.error("[api/z POST]", error);
    const e =
      error instanceof Error
        ? error.message.includes("session")
          ? "session"
          : status === 400
            ? "bad_request"
            : "puzzle"
        : "puzzle";
    return NextResponse.json({ e }, { status });
  }
}