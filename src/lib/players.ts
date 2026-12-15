import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Player = {
  id: string;
  name: string;
  nationality: string;
  continent: string;
  position: string;
  line: string;
  birthYear: number;
  clubs: string[];
  index?: number;
  /** API-Football id when resolved by seasonal sync; never sent to clients. */
  apiFootballId?: number | null;
};

export type PlayersFile = {
  generatedAt?: string;
  syncedAt?: string;
  syncSeason?: number;
  source?: string;
  count: number;
  players: Player[];
};

let cache: Player[] | null = null;
let metaCache: Omit<PlayersFile, "players"> | null = null;

function playersFilePath() {
  return join(process.cwd(), "data", "players.json");
}

function readPlayersFile(): PlayersFile {
  const data = JSON.parse(readFileSync(playersFilePath(), "utf8")) as PlayersFile;
  return data;
}

/** In-memory roster cache hydrated from the JSON backup (kept fresh by sync-roster). */
export function loadPlayers(): Player[] {
  if (cache) return cache;
  const data = readPlayersFile();
  cache = data.players;
  metaCache = {
    generatedAt: data.generatedAt,
    syncedAt: data.syncedAt,
    syncSeason: data.syncSeason,
    source: data.source,
    count: data.count,
  };
  return cache;
}

export function getRosterMeta(): Omit<PlayersFile, "players"> | null {
  if (!metaCache) loadPlayers();
  return metaCache;
}

/** Drop the in-memory cache (e.g. after an external sync rewrote the backup). */
export function reloadPlayers(): Player[] {
  cache = null;
  metaCache = null;
  return loadPlayers();
}

export function getPlayerById(id: string): Player | undefined {
  return loadPlayers().find((p) => p.id === id);
}

export function publicPlayer(p: Player) {
  return {
    id: p.id,
    name: p.name,
    nationality: p.nationality,
    continent: p.continent,
    position: p.position,
    line: p.line,
    birthYear: p.birthYear,
    clubs: p.clubs,
  };
}
