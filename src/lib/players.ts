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
};

type PlayersFile = {
  count: number;
  players: Player[];
};

let cache: Player[] | null = null;

export function loadPlayers(): Player[] {
  if (cache) return cache;
  const path = join(process.cwd(), "data", "players.json");
  const data = JSON.parse(readFileSync(path, "utf8")) as PlayersFile;
  cache = data.players;
  return cache;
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
