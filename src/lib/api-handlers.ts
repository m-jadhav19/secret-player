import { getPlayerById, loadPlayers, publicPlayer } from "@/lib/players";
import { buildRankMap, heatForRank } from "@/lib/ranking";
import {
  createSessionPuzzle,
  getOrCreateDailyPuzzle,
  loadPuzzle,
  puzzlePublicMeta,
  type PuzzleKind,
} from "@/lib/secret";

export async function fetchPlayersPayload() {
  const players = loadPlayers().map(publicPlayer);
  return { c: players.length, pl: players };
}

function toShortPuzzle(meta: ReturnType<typeof puzzlePublicMeta>) {
  const base = {
    pid: meta.puzzleId,
    kd: meta.kind,
    n: meta.playerCount,
    rw: meta.rareWindowDays,
    d: meta.date ?? null,
    sid: meta.sessionId ?? null,
  };
  if ("debugSecretPlayerId" in meta) {
    return {
      ...base,
      dbg: meta.debugSecretPlayerId,
      dbgn: meta.debugSecretName,
    };
  }
  return base;
}

export async function fetchPuzzleGetPayload() {
  const { puzzle, date } = await getOrCreateDailyPuzzle();
  const players = loadPlayers();
  return toShortPuzzle(puzzlePublicMeta({ puzzle, playerCount: players.length, date }));
}

type PuzzlePostIn = { kind?: string; kd?: string };

export async function fetchPuzzlePostPayload(body: PuzzlePostIn) {
  const kind = body.kd ?? body.kind;
  if (kind !== "session") {
    throw Object.assign(new Error('Use kd: "session"'), { status: 400 });
  }
  const { puzzle, sessionId } = await createSessionPuzzle();
  const players = loadPlayers();
  return toShortPuzzle(
    puzzlePublicMeta({ puzzle, playerCount: players.length, sessionId }),
  );
}

type GuessPostIn = {
  playerId?: string;
  pid?: string;
  kind?: PuzzleKind;
  kd?: PuzzleKind;
  sessionId?: string;
  sid?: string;
};

export async function fetchGuessPayload(body: GuessPostIn) {
  const playerId = body.pid ?? body.playerId;
  if (!playerId || typeof playerId !== "string") {
    throw Object.assign(new Error("pid required"), { status: 400 });
  }

  const guessed = getPlayerById(playerId);
  if (!guessed) {
    throw Object.assign(new Error("Unknown player"), { status: 404 });
  }

  const kind = body.kd ?? body.kind;
  const sessionId = body.sid ?? body.sessionId;

  const { secret } = await loadPuzzle({
    kind: kind === "session" ? "session" : "daily",
    sessionId,
  });

  const players = loadPlayers();
  const ranks = buildRankMap(players, secret);
  const rank = ranks.get(guessed.id) ?? players.length;
  const won = rank === 1;
  const heat = heatForRank(rank, players.length);

  return {
    r: rank,
    w: won,
    p: publicPlayer(guessed),
    h: heat,
    n: players.length,
    ...(won ? { x: publicPlayer(secret) } : {}),
  };
}