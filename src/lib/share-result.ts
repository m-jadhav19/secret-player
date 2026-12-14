import { formatRank, rankTone, type RankTone } from "@/lib/ui";

/**
 * Heat emojis aligned with `rankTone` cutoffs in ui.ts:
 * hot ≤20 → 🟩, warm ≤100 → 🟨, mid ≤500 → 🟦, else cold → ⬜
 */
const HEAT_BY_TONE: Record<RankTone, string> = {
  hot: "🟩",
  warm: "🟨",
  mid: "🟦",
  cold: "⬜",
};

export function rankHeatEmoji(rank: number): string {
  return HEAT_BY_TONE[rankTone(rank)];
}

export function buildShareText(input: {
  outcome: "won" | "conceded" | null;
  guessCount: number;
  bestRank: number | null;
  pathRanks: number[];
  kind: "daily" | "session";
  date?: string;
}): string {
  const { outcome, guessCount, bestRank, pathRanks, kind, date } = input;
  const label =
    kind === "daily" && date ? `Daily · ${date}` : "Session puzzle";
  const headline =
    outcome === "won"
      ? "Found the ghost"
      : outcome === "conceded"
        ? "Conceded — secret revealed"
        : "Still hunting";
  const best = bestRank != null ? formatRank(bestRank) : "—";
  const heatmap = pathRanks.map(rankHeatEmoji).join("");

  return [
    `PLAYER UNKNOWN ${label}`,
    `${headline} in ${guessCount} guess${guessCount === 1 ? "" : "es"} (best #${best})`,
    heatmap,
  ].join("\n");
}

export async function shareOrCopy(
  text: string,
): Promise<"shared" | "copied" | "prompt"> {
  if (typeof navigator !== "undefined" && typeof navigator.share === "function") {
    try {
      await navigator.share({ text });
      return "shared";
    } catch (err) {
      if (err instanceof Error && err.name === "AbortError") {
        throw err;
      }
    }
  }

  try {
    await navigator.clipboard.writeText(text);
    return "copied";
  } catch {
    window.prompt("Copy your result:", text);
    return "prompt";
  }
}