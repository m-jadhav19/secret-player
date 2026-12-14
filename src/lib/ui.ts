import type { Player } from "@/lib/players";

const POSITION_LABELS: Record<string, string> = {
  GK: "Goalkeeper",
  CB: "Centre-back",
  LB: "Left-back",
  RB: "Right-back",
  DM: "Defensive midfielder",
  CM: "Central midfielder",
  AM: "Attacking midfielder",
  RM: "Right midfielder",
  LW: "Left winger",
  RW: "Right winger",
  ST: "Striker",
};

export function positionLabel(code: string) {
  return POSITION_LABELS[code] || code;
}

export function playerSubtitle(p: Player) {
  return `${p.nationality} · ${positionLabel(p.position)} · ${p.clubs.slice(0, 2).join(", ")}`;
}

export function latestClubLabel(p: Player): string {
  const last = p.clubs.at(-1)?.trim();
  if (!last) return "Retired";
  return last;
}

export function playerSearchMeta(p: Player): string {
  return `${positionLabel(p.position)} · ${latestClubLabel(p)}`;
}

/** 0–1 closeness for bars (rank 1 = full). */
export function closeness(rank: number, total: number) {
  if (total <= 1) return 1;
  const t = Math.max(1, Math.min(rank, total));
  // Log scale so early ranks still look meaningful
  const score = 1 - Math.log(t) / Math.log(total);
  return Math.max(0.04, Math.min(1, score));
}

export type RankTone = "hot" | "warm" | "mid" | "cold";

export function rankTone(rank: number): RankTone {
  if (rank <= 20) return "hot";
  if (rank <= 100) return "warm";
  if (rank <= 500) return "mid";
  return "cold";
}

export function formatRank(rank: number) {
  return rank.toLocaleString("en-US");
}
