import type { Player } from "./players";

const POSITION_GROUPS: Record<string, string> = {
  GK: "GK",
  CB: "DEF",
  LB: "DEF",
  RB: "DEF",
  DM: "MID",
  CM: "MID",
  AM: "MID",
  RM: "MID",
  LW: "ATT",
  RW: "ATT",
  ST: "ATT",
};

function clubOverlap(a: Player, b: Player): number {
  const setB = new Set(b.clubs);
  let shared = 0;
  for (const c of a.clubs) if (setB.has(c)) shared += 1;
  return shared;
}

/** Lower distance = closer to secret. */
export function distance(a: Player, b: Player): number {
  let d = 0;
  if (a.nationality === b.nationality) d += 0;
  else if (a.continent === b.continent) d += 28;
  else d += 70;

  const lineA = a.line || POSITION_GROUPS[a.position];
  const lineB = b.line || POSITION_GROUPS[b.position];
  if (a.position === b.position) d += 0;
  else if (lineA === lineB) d += 18;
  else d += 48;

  const shared = clubOverlap(a, b);
  if (shared === 0) d += 55;
  else d += Math.max(0, 55 - shared * 22);

  d += Math.min(45, Math.abs(a.birthYear - b.birthYear) * 1.35);
  d += Math.abs(a.name.length - b.name.length) * 0.01;
  return d;
}

export function buildRankMap(players: Player[], secret: Player): Map<string, number> {
  const scored = players.map((p) => ({
    id: p.id,
    dist: p.id === secret.id ? -1 : distance(p, secret),
  }));
  scored.sort((x, y) => x.dist - y.dist || x.id.localeCompare(y.id));
  const map = new Map<string, number>();
  scored.forEach((row, i) => map.set(row.id, i + 1));
  return map;
}

export function heatForRank(rank: number, total: number) {
  const pct = rank / total;
  if (rank === 1) return { label: "Found", className: "hot" as const };
  if (pct <= 0.02 || rank <= 10) return { label: "Scorching", className: "hot" as const };
  if (pct <= 0.08 || rank <= 40) return { label: "Warm", className: "warm" as const };
  if (pct <= 0.25) return { label: "Cool", className: "cold" as const };
  return { label: "Ice cold", className: "cold" as const };
}
