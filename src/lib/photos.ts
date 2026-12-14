import {
  apiFootballGet,
  birthYearFromDate,
  currentSeasonYear,
  getApiFootballKey,
  nameTokens,
  nationalityMatches,
  playerPhotoMediaUrl,
  profileNameMatches,
  TOP_LEAGUE_IDS,
} from "@/lib/api-football";
import { sql } from "@/lib/db";
import type { Player } from "@/lib/players";

type PhotoRow = {
  player_id: string;
  api_football_id: number | null;
  photo_url: string | null;
  status: "matched" | "unmatched" | "pending";
};

type ProfileHit = {
  id: number;
  name: string;
  firstname?: string;
  lastname?: string;
  birth?: { date?: string };
  nationality?: string;
  photo?: string | null;
};

type TeamSeason = {
  team?: { id?: number; name?: string };
  leagues?: { id?: number }[];
};

async function readPhotoRow(playerId: string): Promise<PhotoRow | null> {
  const rows = await sql<PhotoRow>(
    `select player_id, api_football_id, photo_url, status
     from player_photos where player_id = $1`,
    [playerId],
  );
  return rows[0] ?? null;
}

async function upsertPhoto(
  playerId: string,
  status: PhotoRow["status"],
  apiFootballId: number | null,
  photoUrl: string | null,
): Promise<void> {
  await sql(
    `insert into player_photos (player_id, api_football_id, photo_url, status, updated_at)
     values ($1, $2, $3, $4, now())
     on conflict (player_id) do update set
       api_football_id = excluded.api_football_id,
       photo_url = excluded.photo_url,
       status = excluded.status,
       updated_at = now()`,
    [playerId, apiFootballId, photoUrl, status],
  );
}

async function playerInTopLeague(apiPlayerId: number): Promise<boolean> {
  const season = currentSeasonYear();
  for (const leagueId of TOP_LEAGUE_IDS) {
    const rows = await apiFootballGet<{ player?: { id?: number } }>("/players", {
      id: apiPlayerId,
      league: leagueId,
      season,
    });
    if (rows?.some((row) => row.player?.id === apiPlayerId)) return true;
  }

  const teams = await apiFootballGet<TeamSeason>("/players/teams", { player: apiPlayerId });
  if (!teams?.length) return false;
  for (const entry of teams) {
    const teamId = entry.team?.id;
    if (!teamId) continue;
    for (const leagueId of TOP_LEAGUE_IDS) {
      const check = await apiFootballGet<{ team?: { id?: number } }>("/teams", {
        id: teamId,
        league: leagueId,
        season,
      });
      if (check?.some((row) => row.team?.id === teamId)) return true;
    }
  }
  return false;
}

async function matchPlayerPhoto(player: Player): Promise<{ id: number; url: string } | null> {
  const key = await getApiFootballKey();
  if (!key) return null;

  const tokens = nameTokens(player.name);
  const searchTerm = tokens.length > 1 ? tokens[tokens.length - 1]! : tokens[0];
  if (!searchTerm) return null;

  const profiles = await apiFootballGet<ProfileHit>("/players/profiles", {
    search: searchTerm,
  });
  if (!profiles?.length) return null;

  const candidates = profiles.filter((profile) => {
    if (!profileNameMatches(player.name, profile.name)) return false;
    const birthYear = birthYearFromDate(profile.birth?.date);
    if (birthYear !== null && birthYear !== player.birthYear) return false;
    if (
      profile.nationality &&
      !nationalityMatches(player.nationality, profile.nationality)
    ) {
      return false;
    }
    return true;
  });

  for (const profile of candidates) {
    const inTop = await playerInTopLeague(profile.id);
    if (!inTop) continue;
    const url = profile.photo?.trim() || playerPhotoMediaUrl(profile.id);
    return { id: profile.id, url };
  }

  if (candidates.length === 1) {
    const profile = candidates[0]!;
    const url = profile.photo?.trim() || playerPhotoMediaUrl(profile.id);
    return { id: profile.id, url };
  }

  return null;
}

export async function getCachedPlayerPhoto(playerId: string): Promise<string | null> {
  try {
    const row = await readPhotoRow(playerId);
    if (row?.status === "matched" && row.photo_url) return row.photo_url;
    return null;
  } catch {
    return null;
  }
}

export async function resolvePlayerPhoto(player: Player): Promise<string | null> {
  try {
    const existing = await readPhotoRow(player.id);
    if (existing) {
      if (existing.status === "matched" && existing.photo_url) return existing.photo_url;
      if (existing.status === "unmatched") return null;
    }

    const match = await matchPlayerPhoto(player);
    if (match) {
      await upsertPhoto(player.id, "matched", match.id, match.url);
      return match.url;
    }

    await upsertPhoto(player.id, "unmatched", null, null);
    return null;
  } catch {
    return null;
  }
}