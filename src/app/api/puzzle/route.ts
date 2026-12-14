import { NextResponse } from "next/server";
import { loadPlayers } from "@/lib/players";
import {
  createSessionPuzzle,
  getOrCreateDailyPuzzle,
  puzzlePublicMeta,
} from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** GET — current daily puzzle metadata (never includes the secret). */
export async function GET() {
  try {
    const { puzzle, date } = await getOrCreateDailyPuzzle();
    const players = loadPlayers();
    return NextResponse.json(
      puzzlePublicMeta({ puzzle, playerCount: players.length, date }),
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[api/puzzle GET]", error);
    return NextResponse.json({ error: "Failed to load puzzle" }, { status: 500 });
  }
}

/** POST { kind: "session" } — start a new session puzzle with a rare random secret. */
export async function POST(request: Request) {
  try {
    const body = (await request.json().catch(() => ({}))) as { kind?: string };
    if (body.kind !== "session") {
      return NextResponse.json({ error: 'Use kind: "session"' }, { status: 400 });
    }
    const { puzzle, sessionId } = await createSessionPuzzle();
    const players = loadPlayers();
    return NextResponse.json(
      puzzlePublicMeta({ puzzle, playerCount: players.length, sessionId }),
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    console.error("[api/puzzle POST]", error);
    return NextResponse.json({ error: "Failed to create session puzzle" }, { status: 500 });
  }
}
