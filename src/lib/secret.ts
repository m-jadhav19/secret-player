import { randomUUID } from "node:crypto";
import { sql } from "./db";
import { getPlayerById, loadPlayers, type Player } from "./players";

const RARE_WINDOW_DAYS = 180;
const DEBUG = process.env.GHOST_KIT_DEBUG === "1";

export type PuzzleKind = "daily" | "session";

export type PuzzleRow = {
  id: string;
  player_id: string;
  kind: PuzzleKind;
  puzzle_date: string | null;
  session_id: string | null;
  created_at: string;
};

function utcDateKey(d = new Date()): string {
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, "0")}-${String(d.getUTCDate()).padStart(2, "0")}`;
}

function pickRandom<T>(items: T[]): T {
  return items[Math.floor(Math.random() * items.length)]!;
}

/**
 * Prefer players unused in the last ~180 days.
 * If the pool is exhausted, pick the least-recently-used secret.
 */
export async function chooseRarePlayerId(): Promise<string> {
  const players = loadPlayers();
  const ids = players.map((p) => p.id);

  const since = new Date(Date.now() - RARE_WINDOW_DAYS * 24 * 60 * 60 * 1000).toISOString();
  const recent = await sql<{ player_id: string }>(
    `select distinct player_id
     from secrets
     where created_at >= $1::timestamptz`,
    [since],
  );
  const recentSet = new Set(recent.map((r) => r.player_id));
  const eligible = ids.filter((id) => !recentSet.has(id));
  if (eligible.length > 0) return pickRandom(eligible);

  const lastUsed = await sql<{ player_id: string; last_used: string }>(
    `select player_id, max(created_at) as last_used
     from secrets
     group by player_id
     order by max(created_at) asc`,
  );
  if (lastUsed.length > 0) {
    const known = new Set(ids);
    const lru = lastUsed.find((r) => known.has(r.player_id));
    if (lru) return lru.player_id;
    // Never-used players (shouldn't happen if pool exhausted via recent, but handle)
    const used = new Set(lastUsed.map((r) => r.player_id));
    const never = ids.filter((id) => !used.has(id));
    if (never.length) return pickRandom(never);
    return lastUsed[0]!.player_id;
  }

  return pickRandom(ids);
}

async function insertSecret(params: {
  playerId: string;
  kind: PuzzleKind;
  puzzleDate?: string | null;
  sessionId?: string | null;
}): Promise<PuzzleRow> {
  const rows = await sql<PuzzleRow>(
    `insert into secrets (player_id, kind, puzzle_date, session_id)
     values ($1, $2, $3, $4)
     returning id::text, player_id, kind, puzzle_date::text, session_id, created_at::text`,
    [params.playerId, params.kind, params.puzzleDate ?? null, params.sessionId ?? null],
  );
  return rows[0]!;
}

export async function getOrCreateDailyPuzzle(): Promise<{
  puzzle: PuzzleRow;
  secret: Player;
  date: string;
}> {
  const date = utcDateKey();
  const existing = await sql<PuzzleRow>(
    `select id::text, player_id, kind, puzzle_date::text, session_id, created_at::text
     from secrets
     where kind = 'daily' and puzzle_date = $1::date
     limit 1`,
    [date],
  );
  if (existing[0]) {
    const secret = getPlayerById(existing[0].player_id);
    if (!secret) throw new Error("Daily secret player missing from dataset");
    return { puzzle: existing[0], secret, date };
  }

  // Race-safe: unique index on puzzle_date for daily
  const playerId = await chooseRarePlayerId();
  try {
    const puzzle = await insertSecret({
      playerId,
      kind: "daily",
      puzzleDate: date,
    });
    const secret = getPlayerById(puzzle.player_id);
    if (!secret) throw new Error("Chosen player missing from dataset");
    return { puzzle, secret, date };
  } catch (err) {
    // Concurrent create — re-read
    const again = await sql<PuzzleRow>(
      `select id::text, player_id, kind, puzzle_date::text, session_id, created_at::text
       from secrets
       where kind = 'daily' and puzzle_date = $1::date
       limit 1`,
      [date],
    );
    if (again[0]) {
      const secret = getPlayerById(again[0].player_id);
      if (!secret) throw new Error("Daily secret player missing from dataset");
      return { puzzle: again[0], secret, date };
    }
    throw err;
  }
}

export async function createSessionPuzzle(): Promise<{
  puzzle: PuzzleRow;
  secret: Player;
  sessionId: string;
}> {
  const sessionId = randomUUID();
  const playerId = await chooseRarePlayerId();
  const puzzle = await insertSecret({
    playerId,
    kind: "session",
    sessionId,
  });
  const secret = getPlayerById(puzzle.player_id);
  if (!secret) throw new Error("Chosen player missing from dataset");
  return { puzzle, secret, sessionId };
}

export async function loadPuzzle(opts: {
  kind?: PuzzleKind;
  sessionId?: string | null;
}): Promise<{ puzzle: PuzzleRow; secret: Player; date?: string; sessionId?: string }> {
  if (opts.kind === "session" || opts.sessionId) {
    if (!opts.sessionId) throw new Error("sessionId required");
    const rows = await sql<PuzzleRow>(
      `select id::text, player_id, kind, puzzle_date::text, session_id, created_at::text
       from secrets
       where kind = 'session' and session_id = $1
       limit 1`,
      [opts.sessionId],
    );
    if (!rows[0]) throw new Error("Session puzzle not found");
    const secret = getPlayerById(rows[0].player_id);
    if (!secret) throw new Error("Secret player missing from dataset");
    return { puzzle: rows[0], secret, sessionId: opts.sessionId };
  }
  return getOrCreateDailyPuzzle();
}

export function puzzlePublicMeta(input: {
  puzzle: PuzzleRow;
  playerCount: number;
  date?: string;
  sessionId?: string;
}) {
  const base = {
    puzzleId: input.puzzle.id,
    kind: input.puzzle.kind,
    playerCount: input.playerCount,
    rareWindowDays: RARE_WINDOW_DAYS,
    date: input.date ?? input.puzzle.puzzle_date,
    sessionId: input.sessionId ?? input.puzzle.session_id,
  };
  if (DEBUG) {
    return {
      ...base,
      debugSecretPlayerId: input.puzzle.player_id,
      debugSecretName: getPlayerById(input.puzzle.player_id)?.name,
    };
  }
  return base;
}
