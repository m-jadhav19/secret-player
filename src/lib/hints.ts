import type { Player } from "@/lib/players";
import { positionLabel } from "@/lib/ui";

export type HintKind = "nationality" | "position" | "club";

const HINT_KINDS: readonly HintKind[] = ["nationality", "position", "club"];

export const MAX_HINTS = 2;

export function isHintKind(value: string): value is HintKind {
  return (HINT_KINDS as readonly string[]).includes(value);
}

/** Prefer a non-first career club when the secret has multiple clubs. */
export function pickHintClub(clubs: string[]): string {
  const trimmed = clubs.map((c) => c.trim()).filter(Boolean);
  if (!trimmed.length) return "Unknown";
  if (trimmed.length === 1) return trimmed[0]!;
  const nonFirst = trimmed.slice(1);
  return nonFirst[nonFirst.length - 1]!;
}

export function hintValueForKind(secret: Player, kind: HintKind): string {
  switch (kind) {
    case "nationality":
      return secret.nationality;
    case "position":
      return positionLabel(secret.position);
    case "club":
      return pickHintClub(secret.clubs);
  }
}