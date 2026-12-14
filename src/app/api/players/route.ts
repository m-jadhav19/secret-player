import { NextResponse } from "next/server";
import { loadPlayers, publicPlayer } from "@/lib/players";

export const runtime = "nodejs";

/** Full searchable roster (no secret info). Safe to cache. */
export async function GET() {
  const players = loadPlayers().map(publicPlayer);
  return NextResponse.json(
    { count: players.length, players },
    {
      headers: {
        "cache-control": "public, max-age=3600, stale-while-revalidate=86400",
      },
    },
  );
}
