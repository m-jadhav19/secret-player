import { resolveClubLogos } from "@/lib/club-logos";
import { getCachedPlayerPhoto, resolvePlayerPhoto } from "@/lib/photos";
import { getPlayerById, loadPlayers, publicPlayer, type Player } from "@/lib/players";
import { buildRankMap, heatForRank } from "@/lib/ranking";
import {
  hintValueForKind,
  isHintKind,
  MAX_HINTS,
  type HintKind,
} from "@/lib/hints";
import {
  createSessionPuzzle,
  getOrCreateDailyPuzzle,
  loadPuzzle,
  puzzlePublicMeta,
  type PuzzleKind,
} from "@/lib/secret";

async function secretMedia(secret: Player) {
  const clubs = secret.clubs.slice(0, 4);
  const [photoUrl, clubLogos] = await Promise.all([
    resolvePlayerPhoto(secret),
    resolveClubLogos(clubs),
  ]);
  return {
    ...(photoUrl ? { t: photoUrl } : {}),
    ...(clubs.length ? { k: clubLogos } : {}),
  };
}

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

  if (won) {
    const media = await secretMedia(secret);
    return {
      r: rank,
      w: won,
      p: publicPlayer(guessed),
      h: heat,
      n: players.length,
      x: publicPlayer(secret),
      ...media,
    };
  }

  const cachedPhoto = await getCachedPlayerPhoto(guessed.id);
  return {
    r: rank,
    w: won,
    p: publicPlayer(guessed),
    h: heat,
    n: players.length,
    ...(cachedPhoto ? { t: cachedPhoto } : {}),
  };
}

type HintPostIn = {
  kind?: string;
  kd?: PuzzleKind;
  sessionId?: string;
  sid?: string;
  used?: string[];
};

export async function fetchHintPayload(body: HintPostIn) {
  const kindRaw = body.kind;
  if (!kindRaw || !isHintKind(kindRaw)) {
    throw Object.assign(new Error("kind required"), { status: 400 });
  }
  const kind: HintKind = kindRaw;

  const used = Array.isArray(body.used)
    ? body.used.filter((k): k is HintKind => typeof k === "string" && isHintKind(k))
    : [];
  if (used.length >= MAX_HINTS) {
    throw Object.assign(new Error("no hints left"), { status: 400 });
  }
  if (used.includes(kind)) {
    throw Object.assign(new Error("kind already used"), { status: 400 });
  }

  const puzzleKind = body.kd;
  const sessionId = body.sid ?? body.sessionId;

  const { secret } = await loadPuzzle({
    kind: puzzleKind === "session" ? "session" : "daily",
    sessionId,
  });

  return {
    v: hintValueForKind(secret, kind),
    left: MAX_HINTS - used.length - 1,
    kind,
  };
}

type ConcedePostIn = {
  kind?: PuzzleKind;
  kd?: PuzzleKind;
  sessionId?: string;
  sid?: string;
};

export async function fetchConcedePayload(body: ConcedePostIn) {
  const kind = body.kd ?? body.kind;
  const sessionId = body.sid ?? body.sessionId;

  const { secret } = await loadPuzzle({
    kind: kind === "session" ? "session" : "daily",
    sessionId,
  });

  const media = await secretMedia(secret);
  return {
    x: publicPlayer(secret),
    ...media,
  };
}