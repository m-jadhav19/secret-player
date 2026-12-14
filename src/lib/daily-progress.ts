import type { PublicPlayer } from "@/lib/api-client";

export const DAILY_PROGRESS_KEY = "sp.daily.progress";

export type StoredHintUnlock = {
  kind: "nationality" | "position" | "club";
  label: string;
  value: string;
};

export type StoredGuess = {
  player: PublicPlayer;
  rank: number;
  order: number;
};

export type StoredDailyProgress = {
  date: string;
  puzzleId: string;
  guesses: StoredGuess[];
  hintUnlocks: StoredHintUnlock[];
  hintsLeft: number;
  outcome: "won" | "conceded" | null;
  secret?: PublicPlayer;
  secretPhotoUrl?: string | null;
  secretClubLogos?: { name: string; logoUrl?: string }[];
  latestPhotoUrl?: string | null;
};

function isStoredDailyProgress(value: unknown): value is StoredDailyProgress {
  if (!value || typeof value !== "object") return false;
  const v = value as Record<string, unknown>;
  if (typeof v.date !== "string" || typeof v.puzzleId !== "string") return false;
  if (!Array.isArray(v.guesses) || !Array.isArray(v.hintUnlocks)) return false;
  if (typeof v.hintsLeft !== "number") return false;
  if (v.outcome !== null && v.outcome !== "won" && v.outcome !== "conceded") {
    return false;
  }
  return true;
}

export function loadDailyProgress(date: string): StoredDailyProgress | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem(DAILY_PROGRESS_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!isStoredDailyProgress(parsed)) return null;
    if (parsed.date !== date) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveDailyProgress(data: StoredDailyProgress): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(DAILY_PROGRESS_KEY, JSON.stringify(data));
  } catch {
    // Quota or private mode — ignore
  }
}

export function clearDailyProgress(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(DAILY_PROGRESS_KEY);
  } catch {
    // ignore
  }
}