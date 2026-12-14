import { NextResponse } from "next/server";
import { getPlayerById, loadPlayers, publicPlayer } from "@/lib/players";
import { buildRankMap, heatForRank } from "@/lib/ranking";
import { loadPuzzle } from "@/lib/secret";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type GuessBody = {
  playerId?: string;
  kind?: "daily" | "session";
  sessionId?: string;
};

/**
 * POST a guess. Returns similarity rank only — secret name/id revealed only on win.
 */
export async function POST(request: Request) {
  try {
    const body = (await request.json()) as GuessBody;
    if (!body.playerId || typeof body.playerId !== "string") {
      return NextResponse.json({ error: "playerId required" }, { status: 400 });
    }

    const guessed = getPlayerById(body.playerId);
    if (!guessed) {
      return NextResponse.json({ error: "Unknown player" }, { status: 404 });
    }

    const { secret } = await loadPuzzle({
      kind: body.kind === "session" ? "session" : "daily",
      sessionId: body.sessionId,
    });

    const players = loadPlayers();
    const ranks = buildRankMap(players, secret);
    const rank = ranks.get(guessed.id) ?? players.length;
    const won = rank === 1;
    const heat = heatForRank(rank, players.length);

    return NextResponse.json(
      {
        rank,
        heat,
        player: publicPlayer(guessed),
        won,
        playerCount: players.length,
        // Only reveal the secret after a winning guess
        ...(won
          ? {
              secret: publicPlayer(secret),
            }
          : {}),
      },
      { headers: { "cache-control": "no-store" } },
    );
  } catch (error) {
    const message = error instanceof Error ? error.message : "Guess failed";
    const status = message.includes("not found") ? 404 : 500;
    if (status === 500) console.error("[api/guess]", error);
    return NextResponse.json({ error: message }, { status });
  }
}
